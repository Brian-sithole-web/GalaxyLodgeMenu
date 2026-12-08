import { NextResponse } from "next/server";
import { readLodgeBook, updateLodgeBook } from "@/lib/server/lodgeBook";
import { readStaffEmail } from "@/lib/server/staffSession";

/** Command in src/app/api/scans/route.ts. Counts one opening of the guest menu from a phone or the open-app button. */
export async function POST() {
  const saved = await updateLodgeBook((book) => {
    const lodge = { ...book.lodge, qrScanCount: book.lodge.qrScanCount + 1 };
    return { book: { ...book, revision: book.revision + 1, lodge }, result: lodge.qrScanCount };
  });
  return NextResponse.json({ qrScanCount: saved ?? 0 });
}

/** Query. Staff read the scan count. Guests do not need it. */
export async function GET() {
  const staffEmail = await readStaffEmail();
  if (!staffEmail) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const book = await readLodgeBook();
  return NextResponse.json({ qrScanCount: book.lodge.qrScanCount });
}
