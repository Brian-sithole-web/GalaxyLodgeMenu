import { NextResponse } from "next/server";
import { isValidEmailAddress } from "@/lib/emailAddress";
import { guestLodgeView, readLodgeBook } from "@/lib/server/lodgeBook";

/**
 * Query in src/app/api/guest-book/route.ts.
 * A guest phone reads tables, hours, and the invoices for the email on its order.
 * Other guests' email addresses stay on the server.
 */
export async function GET(request: Request) {
  const guestEmail = new URL(request.url).searchParams.get("email") ?? "";
  if (guestEmail && !isValidEmailAddress(guestEmail)) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }
  const book = await readLodgeBook();
  return NextResponse.json({ revision: book.revision, lodge: guestLodgeView(book.lodge, guestEmail) });
}
