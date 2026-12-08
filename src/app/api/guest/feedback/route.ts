import { NextResponse } from "next/server";
import { addGuestFeedback } from "@/lib/lodgeService";
import { updateLodgeBook } from "@/lib/server/lodgeBook";
import { sendOutboundMail } from "@/lib/orderMailTransport";

/**
 * Command in src/app/api/guest/feedback/route.ts.
 * Saves the guest note on the shared book and, when mail is connected, copies it to the lodge mailbox.
 */
export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 4_000) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  const guestName = typeof body.guestName === "string" ? body.guestName : "";
  const guestEmail = typeof body.guestEmail === "string" ? body.guestEmail : "";
  const tableName = typeof body.tableName === "string" ? body.tableName : "";
  const message = typeof body.message === "string" ? body.message : "";
  const rating = typeof body.rating === "number" ? body.rating : 0;

  const saved = await updateLodgeBook((book) => {
    const nextLodge = addGuestFeedback(book.lodge, { guestName, guestEmail, tableName, rating, message });
    if (nextLodge === book.lodge) {
      return null;
    }
    return {
      book: { ...book, revision: book.revision + 1, lodge: nextLodge },
      result: nextLodge.feedbackNotes[0],
    };
  });

  if (!saved) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  const lodgeInbox = process.env.ORDER_MAIL_FROM?.match(/<([^<>]+)>/)?.[1] ?? process.env.ORDER_MAIL_USER ?? "";
  if (lodgeInbox) {
    await sendOutboundMail({
      toAddress: lodgeInbox.trim(),
      subject: "Guest feedback for Galaxy Lodge",
      text: `${guestName || "Guest"} rated ${rating} of 5.\n${message}`,
      html: `<p>${escapeHtml(guestName || "Guest")} rated ${rating} of 5.</p><p>${escapeHtml(message)}</p>`,
    });
  }

  return NextResponse.json({ saved: true });
}

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
