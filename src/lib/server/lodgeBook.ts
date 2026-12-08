import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createSeedCatalog, type MenuCatalog } from "@/lib/menuCatalog";
import {
  createSeedService,
  normalizeLodgeProfile,
  type DiningTable,
  type FoodOrder,
  type GuestFeedback,
  type LodgeService,
} from "@/lib/lodgeService";

export type AccountRecord = {
  emailAddress: string;
  passwordHash: string;
  passwordSalt: string;
};

export type ResetTokenRecord = {
  emailAddress: string;
  tokenHash: string;
  expiresAt: number;
};

type LodgeBookFile = {
  revision: number;
  lodge: LodgeService;
  catalog: MenuCatalog;
  accounts: AccountRecord[];
  resetTokens: ResetTokenRecord[];
};

const bookPath = path.join(process.cwd(), "data", "lodge-book.json");

let writeChain: Promise<unknown> = Promise.resolve();

/**
 * Server helper in src/lib/server.
 * One lodge book on disk, shared by every browser. Guest phones and the kitchen
 * read the same orders. A queue keeps two saves from overwriting each other.
 */
export function updateLodgeBook<T>(change: (book: LodgeBookFile) => { book: LodgeBookFile; result: T } | null): Promise<T | null> {
  const run = writeChain.then(async () => {
    const book = await readLodgeBook();
    const changed = change(book);
    if (!changed) {
      return null;
    }
    await writeLodgeBook(changed.book);
    return changed.result;
  });
  writeChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** Query. The current shared book. Creates the seed lodge the first time. */
export async function readLodgeBook(): Promise<LodgeBookFile> {
  try {
    const storedBook = await readFile(bookPath, "utf8");
    const parsedBook = JSON.parse(storedBook) as LodgeBookFile;
    if (!parsedBook.lodge || !parsedBook.catalog) {
      return seedBook();
    }
    parsedBook.lodge = normalizeLodgeProfile(parsedBook.lodge);
    parsedBook.accounts = Array.isArray(parsedBook.accounts) ? parsedBook.accounts : [];
    parsedBook.resetTokens = Array.isArray(parsedBook.resetTokens) ? parsedBook.resetTokens : [];
    parsedBook.revision = Number.isInteger(parsedBook.revision) ? parsedBook.revision : 1;
    return parsedBook;
  } catch {
    const seededBook = seedBook();
    await writeLodgeBook(seededBook);
    return seededBook;
  }
}

/** Helper. The guest phone sees tables, hours, and only the orders for the email it typed. */
export function guestLodgeView(lodgeService: LodgeService, guestEmail: string): LodgeService {
  const normalizedEmail = guestEmail.trim().toLowerCase();
  return {
    ...lodgeService,
    feedbackNotes: [],
    orders: normalizedEmail
      ? lodgeService.orders.filter((foodOrder) => foodOrder.guestEmail.trim().toLowerCase() === normalizedEmail)
      : [],
  };
}

/**
 * Helper. Keeps a guest order that arrived while staff still had an older copy,
 * and keeps a staff edit that is newer than the copy on disk.
 */
export function mergeLodgeService(
  currentLodge: LodgeService,
  incomingLodge: LodgeService,
  removedTableIds: string[] = [],
): LodgeService {
  const incoming = normalizeLodgeProfile(incomingLodge);
  const current = normalizeLodgeProfile(currentLodge);
  const profileIsNewer = (incoming.profileChangedAt ?? "") > (current.profileChangedAt ?? "");

  return normalizeLodgeProfile({
    ...current,
    lodgeName: profileIsNewer ? incoming.lodgeName : current.lodgeName,
    stores: profileIsNewer ? incoming.stores : current.stores,
    openingHours: profileIsNewer ? incoming.openingHours : current.openingHours,
    taxRatePercent: profileIsNewer ? incoming.taxRatePercent : current.taxRatePercent,
    promotions: profileIsNewer ? incoming.promotions : current.promotions,
    paymentSetup: profileIsNewer ? incoming.paymentSetup : current.paymentSetup,
    profileChangedAt: profileIsNewer ? incoming.profileChangedAt : current.profileChangedAt,
    qrScanCount: current.qrScanCount,
    tables: mergeTables(current.tables, incoming.tables, removedTableIds),
    orders: mergeByChangedAt(current.orders, incoming.orders),
    feedbackNotes: mergeByChangedAt(current.feedbackNotes, incoming.feedbackNotes),
  });
}

export function hashPassword(password: string, passwordSalt = randomBytes(16).toString("hex")): { passwordHash: string; passwordSalt: string } {
  const passwordHash = scryptSync(password, passwordSalt, 32).toString("hex");
  return { passwordHash, passwordSalt };
}

export function passwordMatches(password: string, account: AccountRecord): boolean {
  const nextHash = scryptSync(password, account.passwordSalt, 32);
  const savedHash = Buffer.from(account.passwordHash, "hex");
  if (nextHash.length !== savedHash.length) {
    return false;
  }
  return timingSafeEqual(nextHash, savedHash);
}

export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function seedBook(): LodgeBookFile {
  return {
    revision: 1,
    lodge: createSeedService(),
    catalog: createSeedCatalog(),
    accounts: [],
    resetTokens: [],
  };
}

async function writeLodgeBook(book: LodgeBookFile): Promise<void> {
  await mkdir(path.dirname(bookPath), { recursive: true });
  await writeFile(bookPath, JSON.stringify(book), "utf8");
}

function mergeTables(currentTables: DiningTable[], incomingTables: DiningTable[], removedTableIds: string[]): DiningTable[] {
  const removedIds = new Set(removedTableIds);
  return mergeByChangedAt(currentTables, incomingTables).filter((diningTable) => !removedIds.has(diningTable.id));
}

function mergeByChangedAt<T extends { id: string; changedAt?: string }>(currentRecords: T[], incomingRecords: T[]): T[] {
  const currentById = new Map(currentRecords.map((record) => [record.id, record]));
  const incomingById = new Map(incomingRecords.map((record) => [record.id, record]));
  const recordIds = new Set([...currentById.keys(), ...incomingById.keys()]);
  const mergedRecords: T[] = [];

  recordIds.forEach((recordId) => {
    const currentRecord = currentById.get(recordId);
    const incomingRecord = incomingById.get(recordId);
    if (!incomingRecord || !currentRecord) {
      const onlyRecord = incomingRecord ?? currentRecord;
      if (onlyRecord) {
        mergedRecords.push(onlyRecord);
      }
      return;
    }
    mergedRecords.push((incomingRecord.changedAt ?? "") >= (currentRecord.changedAt ?? "") ? incomingRecord : currentRecord);
  });

  return mergedRecords;
}

export function newerOrderFirst(leftOrder: FoodOrder, rightOrder: FoodOrder): number {
  return `${rightOrder.orderedOn} ${rightOrder.orderedAt}`.localeCompare(`${leftOrder.orderedOn} ${leftOrder.orderedAt}`);
}

export function newerFeedbackFirst(leftNote: GuestFeedback, rightNote: GuestFeedback): number {
  return `${rightNote.sentOn} ${rightNote.sentAt}`.localeCompare(`${leftNote.sentOn} ${leftNote.sentAt}`);
}
