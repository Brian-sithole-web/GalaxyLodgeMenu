import type { MenuCatalog } from "@/lib/menuCatalog";
import type { LodgeService } from "@/lib/lodgeService";
import { readGuestUpdateEmail } from "@/lib/lodgeSession";

let guestBookEmail = "";
let knownTableIds: string[] = [];
let removedTableIds: string[] = [];
let lodgeSaveInFlight = 0;

/**
 * Client helper in src/lib.
 * Remembers the email typed on this scan so the guest book can return that guest's invoices.
 */
export function rememberGuestBookEmail(emailAddress: string): void {
  guestBookEmail = emailAddress.trim();
}

/** Helper. Remembers the tables already on the server so a later save can name a real delete. */
export function rememberSharedTables(tableIds: string[]): void {
  knownTableIds = tableIds;
}

/** Query. Staff cookie loads the full book. A guest phone loads tables and its own invoices. */
export async function loadSharedLodge(): Promise<LodgeService | null> {
  const staffResponse = await fetch("/api/lodge");
  if (staffResponse.ok) {
    const body = (await staffResponse.json()) as { lodge: LodgeService };
    knownTableIds = body.lodge.tables.map((diningTable) => diningTable.id);
    return body.lodge;
  }

  const guestEmail = guestBookEmail || readGuestUpdateEmail();
  const guestResponse = await fetch(`/api/guest-book?email=${encodeURIComponent(guestEmail)}`);
  if (!guestResponse.ok) {
    return null;
  }
  const body = (await guestResponse.json()) as { lodge: LodgeService };
  return body.lodge;
}

/** Command. Staff send their book. A 401 means this browser is a guest and must not replace the book. */
export async function publishSharedLodge(lodgeService: LodgeService): Promise<LodgeService | null> {
  const nextTableIds = new Set(lodgeService.tables.map((diningTable) => diningTable.id));
  const justRemoved = knownTableIds.filter((tableId) => !nextTableIds.has(tableId));
  removedTableIds = [...new Set([...removedTableIds, ...justRemoved])];
  knownTableIds = [...nextTableIds];

  lodgeSaveInFlight += 1;
  try {
    const response = await fetch("/api/lodge", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lodge: lodgeService,
        removedTableIds,
      }),
    });
    if (!response.ok) {
      return null;
    }
    removedTableIds = [];
    const body = (await response.json()) as { lodge: LodgeService };
    knownTableIds = body.lodge.tables.map((diningTable) => diningTable.id);
    return body.lodge;
  } finally {
    lodgeSaveInFlight -= 1;
  }
}

export function lodgeSaveIsRunning(): boolean {
  return lodgeSaveInFlight > 0;
}

export async function loadSharedCatalog(): Promise<MenuCatalog | null> {
  const response = await fetch("/api/menu");
  if (!response.ok) {
    return null;
  }
  const body = (await response.json()) as { catalog: MenuCatalog };
  return body.catalog;
}

export async function publishSharedCatalog(catalog: MenuCatalog): Promise<boolean> {
  const response = await fetch("/api/menu", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ catalog }),
  });
  return response.ok;
}

/**
 * Helper. Marks the records that changed so the server can keep a newer guest order
 * that this browser has not loaded yet.
 */
export function stampLodgeChanges(previousLodge: LodgeService | null, nextLodge: LodgeService): LodgeService {
  const changedAt = new Date().toISOString();
  const previousOrders = new Map((previousLodge?.orders ?? []).map((foodOrder) => [foodOrder.id, stableRecord(foodOrder)]));
  const previousFeedback = new Map((previousLodge?.feedbackNotes ?? []).map((note) => [note.id, stableRecord(note)]));
  const previousTables = new Map((previousLodge?.tables ?? []).map((diningTable) => [diningTable.id, stableRecord(diningTable)]));
  const profileChanged =
    !previousLodge ||
    stableRecord({
      lodgeName: previousLodge.lodgeName,
      openingHours: previousLodge.openingHours,
      taxRatePercent: previousLodge.taxRatePercent,
      promotions: previousLodge.promotions,
      paymentSetup: previousLodge.paymentSetup,
      stores: previousLodge.stores,
    }) !==
      stableRecord({
        lodgeName: nextLodge.lodgeName,
        openingHours: nextLodge.openingHours,
        taxRatePercent: nextLodge.taxRatePercent,
        promotions: nextLodge.promotions,
        paymentSetup: nextLodge.paymentSetup,
        stores: nextLodge.stores,
      });

  return {
    ...nextLodge,
    profileChangedAt: profileChanged ? changedAt : nextLodge.profileChangedAt,
    orders: nextLodge.orders.map((foodOrder) =>
      previousOrders.get(foodOrder.id) === stableRecord(foodOrder) ? foodOrder : { ...foodOrder, changedAt },
    ),
    tables: nextLodge.tables.map((diningTable) =>
      previousTables.get(diningTable.id) === stableRecord(diningTable) ? diningTable : { ...diningTable, changedAt },
    ),
    feedbackNotes: nextLodge.feedbackNotes.map((note) =>
      previousFeedback.get(note.id) === stableRecord(note) ? note : { ...note, changedAt },
    ),
  };
}

function stableRecord(value: unknown): string {
  return JSON.stringify(value, (key, entry) => (key === "changedAt" || key === "profileChangedAt" ? undefined : entry));
}
