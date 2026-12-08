import { NextResponse } from "next/server";
import type { MenuCatalog } from "@/lib/menuCatalog";
import { readLodgeBook, updateLodgeBook } from "@/lib/server/lodgeBook";
import { readStaffEmail } from "@/lib/server/staffSession";

/** Query in src/app/api/menu/route.ts. The guest menu and the portal read the same dishes. */
export async function GET() {
  const book = await readLodgeBook();
  return NextResponse.json({ catalog: book.catalog });
}

/** Command. Staff replace the catalog after an edit or an import. */
export async function PUT(request: Request) {
  const staffEmail = await readStaffEmail();
  if (!staffEmail) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 8_000_000) {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  let catalog: MenuCatalog;
  try {
    const parsedBody = JSON.parse(rawBody) as { catalog?: MenuCatalog };
    if (!parsedBody.catalog || !Array.isArray(parsedBody.catalog.menus) || !Array.isArray(parsedBody.catalog.archivedMenus)) {
      return NextResponse.json({ error: "Rejected." }, { status: 400 });
    }
    catalog = parsedBody.catalog;
  } catch {
    return NextResponse.json({ error: "Rejected." }, { status: 400 });
  }

  const saved = await updateLodgeBook((book) => ({
    book: { ...book, revision: book.revision + 1, catalog },
    result: catalog,
  }));
  return NextResponse.json({ catalog: saved });
}
