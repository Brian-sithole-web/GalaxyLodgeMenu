import { NextResponse } from "next/server";
import { clearStaffSession } from "@/lib/server/staffSession";

/** Command in src/app/api/auth/logout/route.ts. Drops the staff cookie. */
export async function POST() {
  await clearStaffSession();
  return NextResponse.json({ signedOut: true });
}
