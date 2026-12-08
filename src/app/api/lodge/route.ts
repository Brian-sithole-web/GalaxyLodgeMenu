import { NextResponse } from "next/server";
import { normalizeLodgeProfile, type LodgeService } from "@/lib/lodgeService";
import { mergeLodgeService, readLodgeBook, updateLodgeBook } from "@/lib/server/lodgeBook";
import { readStaffEmail } from "@/lib/server/staffSession";

/**
 * Query in src/app/api/lodge/route.ts.
 * The kitchen and the portal read the shared book. A guest phone uses the guest book instead.
 */
export async function GET() {
  const staffEmail = await readStaffEmail();
  if (!staffEmail) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  const book = await readLodgeBook();
  return NextResponse.json({ revision: book.revision, lodge: book.lodge });
}

/**
 * Command in src/app/api/lodge/route.ts.
 * Staff save the floor, invoices, hours, tax, and promotions.
 * The merge keeps a guest order that landed after this browser loaded the book.
 */
export async function PUT(request: Request) {
  const staffEmail = await readStaffEmail();
  if (!staffEmail) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const body = await readJson(request);
  if (!body) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }
  const incomingLodge = body.lodge as LodgeService | undefined;
  if (!incomingLodge || !Array.isArray(incomingLodge.orders) || !Array.isArray(incomingLodge.tables)) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }
  const removedTableIds = Array.isArray(body.removedTableIds)
    ? body.removedTableIds.filter((tableId): tableId is string => typeof tableId === "string").slice(0, 40)
    : [];

  const saved = await updateLodgeBook((book) => {
    const lodge = mergeLodgeService(book.lodge, normalizeLodgeProfile(incomingLodge), removedTableIds);
    lodge.orders.sort((leftOrder, rightOrder) =>
      `${rightOrder.orderedOn} ${rightOrder.orderedAt}`.localeCompare(`${leftOrder.orderedOn} ${leftOrder.orderedAt}`),
    );
    return {
      book: { ...book, revision: book.revision + 1, lodge },
      result: { revision: book.revision + 1, lodge },
    };
  });

  return NextResponse.json(saved);
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 2_000_000) {
    return null;
  }
  try {
    const parsedBody = JSON.parse(rawBody) as unknown;
    if (!parsedBody || typeof parsedBody !== "object") {
      return null;
    }
    return parsedBody as Record<string, unknown>;
  } catch {
    return null;
  }
}
