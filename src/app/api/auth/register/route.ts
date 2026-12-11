import { NextResponse } from "next/server";
import { isValidEmailAddress } from "@/lib/emailAddress";
import { hashPassword, updateLodgeBook } from "@/lib/server/lodgeBook";
import { writeStaffSession } from "@/lib/server/staffSession";

/** Command in src/app/api/auth/register/route.ts. Stores a hashed password and signs the browser in. */
export async function POST(request: Request) {
  try {
    return await registerAccount(request);
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
}

/** Helper. Stores the new staff account, or reports that the address is already in use. */
async function registerAccount(request: Request) {
  const body = await readAuthBody(request);
  if (!body) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }
  const emailAddress = body.emailAddress.trim().toLowerCase();
  if (!isValidEmailAddress(emailAddress) || body.password.length < 8 || body.password.length > 72) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  const created = await updateLodgeBook((book) => {
    if (book.accounts.some((account) => account.emailAddress === emailAddress)) {
      return null;
    }
    const password = hashPassword(body.password);
    return {
      book: {
        ...book,
        accounts: [...book.accounts, { emailAddress, passwordHash: password.passwordHash, passwordSalt: password.passwordSalt }],
      },
      result: emailAddress,
    };
  });

  if (!created) {
    return NextResponse.json({ error: "exists" }, { status: 409 });
  }
  await writeStaffSession(emailAddress);
  return NextResponse.json({ emailAddress });
}

async function readAuthBody(request: Request): Promise<{ emailAddress: string; password: string } | null> {
  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 2_000) {
    return null;
  }
  try {
    const parsedBody = JSON.parse(rawBody) as { emailAddress?: string; password?: string };
    if (typeof parsedBody.emailAddress !== "string" || typeof parsedBody.password !== "string") {
      return null;
    }
    return { emailAddress: parsedBody.emailAddress, password: parsedBody.password };
  } catch {
    return null;
  }
}
