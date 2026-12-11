import { NextResponse } from "next/server";
import { isValidEmailAddress } from "@/lib/emailAddress";
// import { passwordMatches, readLodgeBook } from "@/lib/server/lodgeBook";
import { writeStaffSession } from "@/lib/server/staffSession";

/** Command in src/app/api/auth/login/route.ts. Opens a staff session for any email. The password check is paused. */
export async function POST(request: Request) {
  try {
    return await signIn(request);
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}

/** Helper. Reads the email, then opens the staff session without checking a stored password. */
async function signIn(request: Request) {
  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 2_000) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  let emailAddress = "";
  try {
    const parsedBody = JSON.parse(rawBody) as { emailAddress?: string; password?: string };
    emailAddress = (parsedBody.emailAddress ?? "").trim().toLowerCase();
  } catch {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  if (!isValidEmailAddress(emailAddress)) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  // Temporary: any email can sign in. Restore this block to require the stored password again.
  // if (!isValidEmailAddress(emailAddress) || password.length < 8 || password.length > 72) {
  //   return NextResponse.json({ error: "Rejected." }, { status: 400 });
  // }
  // const book = await readLodgeBook();
  // const account = book.accounts.find((storedAccount) => storedAccount.emailAddress === emailAddress);
  // if (!account || !passwordMatches(password, account)) {
  //   return NextResponse.json({ error: "mismatch" }, { status: 401 });
  // }

  await writeStaffSession(emailAddress);
  return NextResponse.json({ emailAddress });
}
