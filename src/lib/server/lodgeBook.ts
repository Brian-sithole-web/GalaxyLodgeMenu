import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { defaultAdminEmailAddress } from "@/lib/defaultAdmin";
import { isValidEmailAddress } from "@/lib/emailAddress";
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
const temporaryBookPath = path.join(tmpdir(), "galaxy-lodge-book.json");

let writeChain: Promise<unknown> = Promise.resolve();
let memoryBook: LodgeBookFile | null = null;
let cachedDefaultAdmin: AccountRecord | null = null;
let cachedDefaultAdminKey = "";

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
  if (memoryBook) {
    return withDefaultAdmin(memoryBook);
  }

  const storedBook = (await readBookFile(bookPath)) ?? (await readBookFile(temporaryBookPath));
  if (storedBook) {
    memoryBook = storedBook;
    return withDefaultAdmin(storedBook);
  }

  const seededBook = withDefaultAdmin(seedBook());
  memoryBook = seededBook;
  await writeLodgeBook(seededBook);
  return seededBook;
}

/** Helper. Reads one saved book. A missing or broken file is treated as absent. */
async function readBookFile(filePath: string): Promise<LodgeBookFile | null> {
  try {
    const storedBook = await readFile(filePath, "utf8");
    const parsedBook = JSON.parse(storedBook) as LodgeBookFile;
    if (!parsedBook.lodge || !parsedBook.catalog) {
      return null;
    }
    parsedBook.lodge = normalizeLodgeProfile(parsedBook.lodge);
    parsedBook.accounts = Array.isArray(parsedBook.accounts) ? parsedBook.accounts : [];
    parsedBook.resetTokens = Array.isArray(parsedBook.resetTokens) ? parsedBook.resetTokens : [];
    parsedBook.revision = Number.isInteger(parsedBook.revision) ? parsedBook.revision : 1;
    return parsedBook;
  } catch {
    return null;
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

/**
 * Helper. Builds the staff account from ADMIN_EMAIL and ADMIN_PASSWORD.
 * The hash is cached so every menu read does not run scrypt again.
 * Returns null when the password is missing or too short, so a deploy
 * without those variables does not invent a password.
 */
function defaultAdminAccount(): AccountRecord | null {
  const emailAddress = (process.env.ADMIN_EMAIL ?? defaultAdminEmailAddress).trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!isValidEmailAddress(emailAddress) || password.length < 8 || password.length > 72) {
    return null;
  }

  const cacheKey = createHash("sha256").update(`${emailAddress}\n${password}`).digest("hex");
  if (cachedDefaultAdmin && cachedDefaultAdminKey === cacheKey) {
    return cachedDefaultAdmin;
  }

  const passwordRecord = hashPassword(password);
  cachedDefaultAdmin = {
    emailAddress,
    passwordHash: passwordRecord.passwordHash,
    passwordSalt: passwordRecord.passwordSalt,
  };
  cachedDefaultAdminKey = cacheKey;
  return cachedDefaultAdmin;
}

/**
 * Helper. Puts the environment admin on the book.
 * When ADMIN_PASSWORD is set, that password is the one that signs in,
 * including when an older copy of the same email is already stored.
 */
function withDefaultAdmin(book: LodgeBookFile): LodgeBookFile {
  const defaultAdmin = defaultAdminAccount();
  if (!defaultAdmin) {
    return book;
  }
  const otherAccounts = book.accounts.filter((account) => account.emailAddress !== defaultAdmin.emailAddress);
  return { ...book, accounts: [...otherAccounts, defaultAdmin] };
}

/**
 * Command. Saves the book where this server can write.
 * The project data folder is used when it is writable. A host that cannot
 * keep that folder, such as Vercel, keeps the book in memory and in the
 * temporary folder so a guest can still place an order.
 */
async function writeLodgeBook(book: LodgeBookFile): Promise<void> {
  memoryBook = book;
  const savedText = JSON.stringify(book);
  try {
    await mkdir(path.dirname(bookPath), { recursive: true });
    await writeFile(bookPath, savedText, "utf8");
    return;
  } catch {
    // The deployed folder is read-only. The temporary folder is tried next.
  }

  try {
    await writeFile(temporaryBookPath, savedText, "utf8");
  } catch {
    // Memory still holds the order for this server while the request finishes.
  }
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
