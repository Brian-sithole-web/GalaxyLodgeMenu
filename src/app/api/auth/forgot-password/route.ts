import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { isValidEmailAddress } from "@/lib/emailAddress";
import { sendOutboundMail } from "@/lib/orderMailTransport";
import { hashResetToken, updateLodgeBook } from "@/lib/server/lodgeBook";

/**
 * Command in src/app/api/auth/forgot-password/route.ts.
 * Emails a reset link when the mailbox is connected.
 * The reply is the same whether or not the email is registered.
 */
export async function POST(request: Request) {
  const emailAddress = await readEmail(request);
  if (!emailAddress) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  const token = randomBytes(24).toString("hex");
  const stored = await updateLodgeBook((book) => {
    if (!book.accounts.some((account) => account.emailAddress === emailAddress)) {
      return { book, result: false };
    }
    const resetTokens = book.resetTokens.filter((resetToken) => resetToken.emailAddress !== emailAddress);
    resetTokens.push({
      emailAddress,
      tokenHash: hashResetToken(token),
      expiresAt: Date.now() + 60 * 60 * 1000,
    });
    return { book: { ...book, resetTokens }, result: true };
  });

  if (!stored) {
    return NextResponse.json({ sent: true });
  }

  const origin = new URL(request.url).origin;
  const resetPath = `/reset-password?token=${token}`;
  const mailed = await sendOutboundMail({
    toAddress: emailAddress,
    subject: "Reset your Galaxy Lodge password",
    text: `Open this link within one hour to choose a new password:\n${origin}${resetPath}`,
    html: `<p>Open this link within one hour to choose a new password.</p><p><a href="${origin}${resetPath}">Reset password</a></p>`,
  });

  if (mailed === "sent") {
    return NextResponse.json({ sent: true });
  }
  if (process.env.NODE_ENV !== "production") {
    return NextResponse.json({ sent: false, reason: "not_connected", resetPath });
  }
  return NextResponse.json({ sent: false, reason: mailed === "not_connected" ? "not_connected" : "failed" });
}

async function readEmail(request: Request): Promise<string | null> {
  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 1_000) {
    return null;
  }
  try {
    const parsedBody = JSON.parse(rawBody) as { emailAddress?: string };
    const emailAddress = (parsedBody.emailAddress ?? "").trim().toLowerCase();
    return isValidEmailAddress(emailAddress) ? emailAddress : null;
  } catch {
    return null;
  }
}
