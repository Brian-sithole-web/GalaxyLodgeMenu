import { NextResponse } from "next/server";
import { isValidEmailAddress } from "@/lib/emailAddress";
import { isLanguageCode } from "@/lib/i18n/languages";
import { placeGuestOrder, type OrderLine, type PaymentMethod } from "@/lib/lodgeService";
import { sendOutboundMail } from "@/lib/orderMailTransport";
import { buildOrderUpdateMessage, mailInputFromFoodOrder } from "@/lib/orderUpdateMessage";
import { guestLodgeView, updateLodgeBook } from "@/lib/server/lodgeBook";

/**
 * Command in src/app/api/guest/orders/route.ts.
 * Turns one scan's cart into an invoice on the shared book, then mails the
 * received receipt to the email stored on that invoice.
 * The kitchen sees the order without sharing a browser with the guest.
 * The invoice stays saved when the mailbox cannot accept the letter.
 */
export async function POST(request: Request) {
  try {
    return await placeOrder(request);
  } catch {
    return NextResponse.json({ error: "The order could not be placed." }, { status: 500 });
  }
}

/** Command. Saves the cart as an invoice, then mails the ordering address. */
async function placeOrder(request: Request) {
  const body = await readJson(request);
  if (!body) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  const guestEmail = typeof body.guestEmail === "string" ? body.guestEmail : "";
  const paymentMethod = body.paymentMethod === "card" ? "card" : body.paymentMethod === "cash" ? "cash" : "";
  const tableId = typeof body.tableId === "string" && body.tableId ? body.tableId : null;
  const guestLanguage = typeof body.languageCode === "string" && isLanguageCode(body.languageCode) ? body.languageCode : undefined;
  const tipAmount = typeof body.tipAmount === "number" ? body.tipAmount : 0;
  const lines = readLines(body.lines);
  if (!isValidEmailAddress(guestEmail) || !paymentMethod || !lines) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  const placed = await updateLodgeBook((book) => {
    const nextLodge = placeGuestOrder(book.lodge, {
      tableId,
      guestEmail,
      paymentMethod: paymentMethod as PaymentMethod,
      lines,
      guestLanguage,
      tipAmount,
    });
    if (nextLodge === book.lodge) {
      return null;
    }
    const placedOrder = nextLodge.orders[0];
    return {
      book: { ...book, revision: book.revision + 1, lodge: nextLodge },
      result: { order: placedOrder, lodge: guestLodgeView(nextLodge, guestEmail) },
    };
  });

  if (!placed) {
    return NextResponse.json({ error: "The order could not be placed." }, { status: 400 });
  }

  const lodgeName = placed.lodge.lodgeName || "Galaxy Lodge";
  const mailInput = mailInputFromFoodOrder(placed.order, lodgeName);
  const mail =
    placed.order.paidStatus === "paid"
      ? await sendPaymentLetters(mailInput)
      : await sendOneLetter({ ...mailInput, letterKind: "received" });
  return NextResponse.json({ ...placed, mail });
}

/** Helper. Sends one letter and returns the mailbox result. */
async function sendOneLetter(mailInput: ReturnType<typeof mailInputFromFoodOrder> & { letterKind?: "successful" | "received" }) {
  const message = buildOrderUpdateMessage(mailInput);
  return sendOutboundMail({
    toAddress: mailInput.guestEmail,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });
}

/**
 * Helper. When the placed order is already paid, the guest gets Order successful,
 * then the received letter at the email stored on that invoice.
 */
async function sendPaymentLetters(mailInput: ReturnType<typeof mailInputFromFoodOrder>) {
  const successfulMail = await sendOneLetter({ ...mailInput, letterKind: "successful" });
  const receivedMail = await sendOneLetter({ ...mailInput, letterKind: "received" });
  if (successfulMail === "sent" && receivedMail === "sent") {
    return "sent";
  }
  if (successfulMail === "not_connected" || receivedMail === "not_connected") {
    return "not_connected";
  }
  return "failed";
}

function readLines(value: unknown): OrderLine[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 40) {
    return null;
  }
  const lines: OrderLine[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") {
      return null;
    }
    const record = entry as Record<string, unknown>;
    if (typeof record.itemId !== "string" || typeof record.itemName !== "string" || typeof record.quantity !== "number") {
      return null;
    }
    if (typeof record.unitAmount !== "number") {
      return null;
    }
    lines.push({
      itemId: record.itemId,
      itemName: record.itemName,
      quantity: record.quantity,
      unitAmount: record.unitAmount,
    });
  }
  return lines;
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 20_000) {
    return null;
  }
  try {
    const parsedBody = JSON.parse(rawBody) as unknown;
    if (!parsedBody || typeof parsedBody !== "object") {
      return null;
    }
    return parsedBody as Record<string, unknown>;
  } catch {
    return null;
  }
}
