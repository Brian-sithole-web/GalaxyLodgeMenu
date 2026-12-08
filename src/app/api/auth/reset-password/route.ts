import { NextResponse } from "next/server";
import { hashPassword, hashResetToken, updateLodgeBook } from "@/lib/server/lodgeBook";

/** Command in src/app/api/auth/reset-password/route.ts. Replaces the password when the emailed token is still valid. */
export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 2_000) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  let token = "";
  let password = "";
  try {
    const parsedBody = JSON.parse(rawBody) as { token?: string; password?: string };
    token = parsedBody.token ?? "";
    password = parsedBody.password ?? "";
  } catch {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  if (!/^[a-f0-9]{48}$/.test(token) || password.length < 8 || password.length > 72) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  const tokenHash = hashResetToken(token);
  const updated = await updateLodgeBook((book) => {
    const resetToken = book.resetTokens.find((storedToken) => storedToken.tokenHash === tokenHash && storedToken.expiresAt > Date.now());
    if (!resetToken) {
      return null;
    }
    const passwordRecord = hashPassword(password);
    return {
      book: {
        ...book,
        accounts: book.accounts.map((account) =>
          account.emailAddress === resetToken.emailAddress
            ? { ...account, passwordHash: passwordRecord.passwordHash, passwordSalt: passwordRecord.passwordSalt }
            : account,
        ),
        resetTokens: book.resetTokens.filter((storedToken) => storedToken.tokenHash !== tokenHash),
      },
      result: true,
    };
  });

  if (!updated) {
    return NextResponse.json({ error: "expired" }, { status: 400 });
  }
  return NextResponse.json({ updated: true });
}
