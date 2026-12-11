import { NextResponse } from "next/server";
import { isValidEmailAddress } from "@/lib/emailAddress";
import { isLanguageCode, type LanguageCode } from "@/lib/i18n/languages";
import { sendOutboundMail } from "@/lib/orderMailTransport";
import { buildOrderUpdateMessage, type OrderLetterKind, type OrderUpdateLine, type OrderUpdateMailInput } from "@/lib/orderUpdateMessage";
import type { DiningKind, OrderProgress, PaymentMethod } from "@/lib/lodgeService";
import { readStaffEmail } from "@/lib/server/staffSession";
import { readLodgeBook } from "@/lib/server/lodgeBook";

const orderProgressValues: OrderProgress[] = ["received", "preparing", "completed"];
const invoicePattern = /^INVOICE-\d{6}-\d{1,6}$/;
const maxBodyCharacters = 8000;
const maxSendsPerMinute = 16;
const recentSends = new Map<string, number[]>();

/**
 * Action in src/app/api/order-updates/route.ts.
 * Sends one order-stage letter to the email stored on that order.
 * The order book lives in the browser, so this handler checks the shape of
 * the message before it uses the mailbox. It does not look up a user row.
 */
export async function POST(request: Request) {
  const staffEmail = await readStaffEmail();
  if (!staffEmail) {
    return NextResponse.json({ sent: false, reason: "rejected" }, { status: 401 });
  }

  if (!allowSend(clientAddress(request))) {
    return NextResponse.json({ sent: false, reason: "failed" }, { status: 429 });
  }

  const rawBody = await request.text();
  if (rawBody.length === 0 || rawBody.length > maxBodyCharacters) {
    return NextResponse.json({ sent: false, reason: "rejected" }, { status: 400 });
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody) as unknown;
  } catch {
    return NextResponse.json({ sent: false, reason: "rejected" }, { status: 400 });
  }

  const mailInput = readOrderUpdate(parsedBody);
  if (!mailInput) {
    return NextResponse.json({ sent: false, reason: "rejected" }, { status: 400 });
  }

  const book = await readLodgeBook();
  const storedOrder = book.lodge.orders.find((foodOrder) => foodOrder.invoiceId === mailInput.invoiceId && !foodOrder.deleted);
  const guestEmail = storedOrder?.guestEmail.trim() || mailInput.guestEmail;
  if (!isValidEmailAddress(guestEmail)) {
    return NextResponse.json({ sent: false, reason: "rejected" }, { status: 400 });
  }
  const addressedMail = { ...mailInput, guestEmail };

  const message = buildOrderUpdateMessage(addressedMail);
  const result = await sendOutboundMail({
    toAddress: addressedMail.guestEmail,
    subject: message.subject,
    text: message.text,
    html: message.html,
  });

  if (result === "sent") {
    return NextResponse.json({ sent: true });
  }
  if (result === "not_connected") {
    return NextResponse.json({ sent: false, reason: "not_connected" }, { status: 503 });
  }
  return NextResponse.json({ sent: false, reason: "failed" }, { status: 502 });
}

/** Helper. Keeps one browser from using the lodge mailbox as an open sender. */
function allowSend(clientKey: string): boolean {
  const now = Date.now();
  const recent = (recentSends.get(clientKey) ?? []).filter((sentAt) => now - sentAt < 60_000);
  if (recent.length >= maxSendsPerMinute) {
    recentSends.set(clientKey, recent);
    return false;
  }
  recent.push(now);
  recentSends.set(clientKey, recent);
  return true;
}

/** Helper. The calling address, used only to count sends. It is not logged. */
function clientAddress(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  if (forwardedFor && /^[a-zA-Z0-9:.]{3,64}$/.test(forwardedFor)) {
    return forwardedFor;
  }
  return "local";
}

/**
 * Helper. Accepts only an order-stage letter.
 * Lodge name, invoice, place, and dish names are length-checked so they
 * cannot add mail headers or turn this route into a general mail form.
 */
function readOrderUpdate(value: unknown): OrderUpdateMailInput | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Record<string, unknown>;
  const guestEmail = plainText(record.guestEmail, 254);
  const invoiceId = plainText(record.invoiceId, 24);
  const lodgeName = plainText(record.lodgeName, 80);
  const collectionPlace = plainText(record.collectionPlace, 80);
  const languageCode = typeof record.languageCode === "string" ? record.languageCode : "";
  const orderProgress = record.orderProgress;
  const letterKind = readLetterKind(record.letterKind, orderProgress);
  const lines = readLines(record.lines);
  const totalAmount = typeof record.totalAmount === "number" ? record.totalAmount : Number.NaN;
  const taxAmount = readOptionalMoney(record.taxAmount);
  const tipAmount = readOptionalMoney(record.tipAmount);
  const discountAmount = readOptionalMoney(record.discountAmount);
  const paymentMethod = readPaymentMethod(record.paymentMethod);
  const diningKind = readDiningKind(record.diningKind);

  if (!guestEmail || !isValidEmailAddress(guestEmail)) {
    return null;
  }
  if (!invoiceId || !invoicePattern.test(invoiceId)) {
    return null;
  }
  if (!lodgeName) {
    return null;
  }
  if (collectionPlace === null) {
    return null;
  }
  if (!isLanguageCode(languageCode)) {
    return null;
  }
  if (!isOrderProgress(orderProgress) || !letterKind || !lines) {
    return null;
  }
  if (!Number.isFinite(totalAmount) || totalAmount < 0 || totalAmount > 1_000_000) {
    return null;
  }
  if (taxAmount === null || tipAmount === null || discountAmount === null || paymentMethod === null || diningKind === null) {
    return null;
  }

  return {
    guestEmail,
    invoiceId,
    lodgeName,
    collectionPlace,
    orderProgress,
    letterKind,
    languageCode: languageCode as LanguageCode,
    lines,
    totalAmount: Math.round(totalAmount * 100) / 100,
    taxAmount,
    tipAmount,
    discountAmount,
    paymentMethod,
    diningKind,
  };
}

/** Helper. Dish lines shown in the letter. Empty is allowed. A broken line rejects the letter. */
function readLines(value: unknown): OrderUpdateLine[] | null {
  if (!Array.isArray(value) || value.length > 40) {
    return null;
  }

  const lines: OrderUpdateLine[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") {
      return null;
    }
    const record = entry as Record<string, unknown>;
    const itemName = plainText(record.itemName, 80);
    const quantity = record.quantity;
    const unitAmount = readOptionalMoney(record.unitAmount);
    if (!itemName || !Number.isInteger(quantity) || Number(quantity) < 1 || Number(quantity) > 20) {
      return null;
    }
    if (unitAmount === null || (unitAmount !== undefined && unitAmount > 100_000)) {
      return null;
    }
    lines.push({
      itemName,
      quantity: Number(quantity),
      ...(unitAmount !== undefined ? { unitAmount } : {}),
    });
  }
  return lines;
}

/** Helper. One line of text. Control characters are removed so they cannot break the letter. */
function plainText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length > maxLength) {
    return null;
  }
  return cleaned;
}

/** Helper. An optional amount. Missing is allowed. A broken amount rejects the letter. */
function readOptionalMoney(value: unknown): number | undefined | null {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1_000_000) {
    return null;
  }
  return Math.round(value * 100) / 100;
}

/** Helper. Cash or card, when the invoice recorded how the guest is paying. */
function readPaymentMethod(value: unknown): PaymentMethod | undefined | null {
  if (value === undefined) {
    return undefined;
  }
  if (value === "cash" || value === "card") {
    return value;
  }
  return null;
}

/** Helper. Dine-in or takeaway, so an order with no table name still names a collection place. */
function readDiningKind(value: unknown): DiningKind | undefined | null {
  if (value === undefined) {
    return undefined;
  }
  if (value === "dineIn" || value === "takeaway") {
    return value;
  }
  return null;
}

/** Helper. The three kitchen stages this letter is allowed to announce. */
function isOrderProgress(value: unknown): value is OrderProgress {
  return typeof value === "string" && orderProgressValues.some((orderProgress) => orderProgress === value);
}

/** Helper. A payment letter, or the kitchen stage already stored on the invoice. */
function readLetterKind(value: unknown, orderProgress: unknown): OrderLetterKind | null {
  if (value === undefined) {
    return isOrderProgress(orderProgress) ? orderProgress : null;
  }
  if (value === "successful" || isOrderProgress(value)) {
    return value;
  }
  return null;
}
