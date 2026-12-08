import { NextResponse } from "next/server";
import { readStaffEmail } from "@/lib/server/staffSession";

/** Query in src/app/api/auth/session/route.ts. The portal uses this before it shows staff pages. */
export async function GET() {
  const emailAddress = await readStaffEmail();
  if (!emailAddress) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  return NextResponse.json({ emailAddress });
}
