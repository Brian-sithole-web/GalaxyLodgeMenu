import { NextResponse } from "next/server";
import { isValidEmailAddress } from "@/lib/emailAddress";
import { passwordMatches, readLodgeBook } from "@/lib/server/lodgeBook";
import { writeStaffSession } from "@/lib/server/staffSession";

/** Command in src/app/api/auth/login/route.ts. Checks the stored password, then sets the staff cookie. */
export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 2_000) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  let emailAddress = "";
  let password = "";
  try {
    const parsedBody = JSON.parse(rawBody) as { emailAddress?: string; password?: string };
    emailAddress = (parsedBody.emailAddress ?? "").trim().toLowerCase();
    password = parsedBody.password ?? "";
  } catch {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  if (!isValidEmailAddress(emailAddress) || password.length < 8 || password.length > 72) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  const book = await readLodgeBook();
  const account = book.accounts.find((storedAccount) => storedAccount.emailAddress === emailAddress);
  if (!account || !passwordMatches(password, account)) {
    return NextResponse.json({ error: "mismatch" }, { status: 401 });
  }

  await writeStaffSession(emailAddress);
  return NextResponse.json({ emailAddress });
}
