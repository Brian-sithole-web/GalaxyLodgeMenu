import { isValidEmailAddress } from "@/lib/emailAddress";
import { publishSharedLodge, stampLodgeChanges } from "@/lib/lodgeSync";
import { isLanguageCode, type LanguageCode } from "@/lib/i18n/languages";
import { createMenuRecordId } from "@/lib/menuCatalog";

export const lodgeServiceStorageKey = "galaxylodge-service";

export type PaymentMethod = "cash" | "card";
export type DeliveryKind = "table" | "pickup" | "delivery";
export type DiningKind = "dineIn" | "takeaway";
export type PaidStatus = "paid" | "unpaid";
export type OrderProgress = "completed" | "preparing" | "received";
export type TableStatus = "available" | "occupied" | "reserved";

export type OrderLine = {
  itemId: string;
  itemName: string;
  quantity: number;
  unitAmount: number;
};

export type FoodOrder = {
  id: string;
  invoiceId: string;
  guestEmail: string;
  paymentMethod: PaymentMethod;
  totalAmount: number;
  lines: OrderLine[];
  orderedOn: string;
  orderedAt: string;
  tableId: string | null;
  deliveryLabel: string;
  deliveryKind: DeliveryKind;
  diningKind: DiningKind;
  paidStatus: PaidStatus;
  orderProgress: OrderProgress;
  /** The language the guest was using when this invoice was opened. Later letters stay in that language. */
  guestLanguage?: LanguageCode;
  deleted: boolean;
  /** When this invoice last changed. The shared book keeps the newer copy. */
  changedAt?: string;
  storeId?: string;
  discountAmount?: number;
  taxAmount?: number;
  tipAmount?: number;
};

export type DiningTable = {
  id: string;
  name: string;
  seats: number;
  status: TableStatus;
  orderId: string | null;
  /** When this table last changed. The shared book keeps the newer copy. */
  changedAt?: string;
};

export type GuestFeedback = {
  id: string;
  guestName: string;
  guestEmail: string;
  tableName: string;
  rating: number;
  message: string;
  sentOn: string;
  sentAt: string;
  storeId?: string;
  changedAt?: string;
};

export type OpeningDay = {
  day: string;
  opens: string;
  closes: string;
};

export type LodgePromotion = {
  id: string;
  title: string;
  details: string;
  active: boolean;
};

export type PaymentSetup = {
  cashEnabled: boolean;
  cardEnabled: boolean;
  cardTerminalName: string;
};

/** A branch the lodge runs. The store menus on the dashboard and Food orders list every one of these. */
export type LodgeStore = {
  id: string;
  name: string;
};

export type LodgeService = {
  lodgeName: string;
  stores: LodgeStore[];
  tables: DiningTable[];
  orders: FoodOrder[];
  feedbackNotes: GuestFeedback[];
  openingHours: OpeningDay[];
  taxRatePercent: number;
  promotions: LodgePromotion[];
  paymentSetup: PaymentSetup;
  qrScanCount: number;
  profileChangedAt?: string;
};

export type ServicePeriod = "today" | "week" | "month" | "all";

export type OrderPatch = Partial<
  Pick<FoodOrder, "paymentMethod" | "paidStatus" | "orderProgress" | "guestEmail" | "totalAmount">
>;

/**
 * Helper. The shared floor and order book for this browser.
 * Table Management and Food orders both read this record, so seating a table
 * creates the invoice, and deleting that invoice frees the table.
 */
export function readLodgeService(): LodgeService {
  if (typeof window === "undefined") {
    return createSeedService();
  }

  const storedService = window.localStorage.getItem(lodgeServiceStorageKey);
  if (!storedService) {
    const seedService = createSeedService();
    writeLodgeService(seedService);
    return seedService;
  }

  try {
    const parsedService = JSON.parse(storedService) as LodgeService;
    if (!Array.isArray(parsedService.tables) || !Array.isArray(parsedService.orders)) {
      return createSeedService();
    }
    if (!parsedService.lodgeName || !parsedService.lodgeName.trim()) {
      parsedService.lodgeName = "Galaxy Lodge";
    }
    parsedService.stores = normalizeStores(parsedService);
    parsedService.feedbackNotes = normalizeFeedbackNotes(parsedService.feedbackNotes);
    parsedService.orders = parsedService.orders.map((foodOrder) => ({
      ...foodOrder,
      lines: Array.isArray(foodOrder.lines) ? foodOrder.lines : [],
      guestLanguage: isLanguageCode(String(foodOrder.guestLanguage ?? "")) ? foodOrder.guestLanguage : undefined,
    }));
    return normalizeLodgeProfile(parsedService);
  } catch {
    return createSeedService();
  }
}

/** Helper. Saves the floor locally and sends it to the shared book when this browser is signed in as staff. */
export function writeLodgeService(lodgeService: LodgeService): void {
  const previousRaw = window.localStorage.getItem(lodgeServiceStorageKey);
  let previousLodge: LodgeService | null = null;
  if (previousRaw) {
    try {
      previousLodge = JSON.parse(previousRaw) as LodgeService;
    } catch {
      previousLodge = null;
    }
  }
  const stampedLodge = stampLodgeChanges(previousLodge, normalizeLodgeProfile(lodgeService));
  window.localStorage.setItem(lodgeServiceStorageKey, JSON.stringify(stampedLodge));
  void publishSharedLodge(stampedLodge);
}

/** Helper. Renders a rand amount the way both screens show it, currency after the number. */
export function formatOrderTotal(totalAmount: number): string {
  return `${totalAmount.toFixed(2)} ZAR`;
}

/**
 * Query. Invoices in the dashboard period. Deleted invoices stay out, so every tab
 * counts the same open book. All keeps the older sample invoices visible.
 */
export function ordersForPeriod(orders: FoodOrder[], period: ServicePeriod, today: Date): FoodOrder[] {
  const openOrders = orders.filter((foodOrder) => !foodOrder.deleted);
  if (period === "all") {
    return openOrders;
  }

  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(start);
  if (period === "week") {
    const weekday = start.getDay();
    const daysSinceMonday = weekday === 0 ? 6 : weekday - 1;
    start.setDate(start.getDate() - daysSinceMonday);
    end.setDate(start.getDate() + 6);
  } else if (period === "month") {
    start.setDate(1);
    end.setMonth(start.getMonth() + 1, 0);
  }

  const startKey = formatServiceDate(start);
  const endKey = formatServiceDate(end);
  return openOrders.filter((foodOrder) => foodOrder.orderedOn >= startKey && foodOrder.orderedOn <= endKey);
}

export type OrderSummary = {
  orderCount: number;
  revenue: number;
  customerCount: number;
  cashTotal: number;
  cardTotal: number;
  cashCount: number;
  cardCount: number;
};

export type InvoiceFinance = {
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  tipAmount: number;
  totalAmount: number;
};

export type AccountingBook = {
  sales: number;
  discounts: number;
  orderCount: number;
  tax: number;
  tip: number;
  paidTotal: number;
  unpaidTotal: number;
};

/**
 * Query. The money parts of one invoice.
 * The charged total stays the invoice total. Discount, tax, and tip are the amounts saved on that invoice.
 * When the invoice has no dish lines, the subtotal is the total with those amounts put back.
 */
export function readInvoiceFinance(foodOrder: FoodOrder): InvoiceFinance {
  const discountAmount = savedAmount(foodOrder.discountAmount);
  const taxAmount = savedAmount(foodOrder.taxAmount);
  const tipAmount = savedAmount(foodOrder.tipAmount);
  const lineSubtotal = foodOrder.lines.reduce(
    (total, line) => total + savedAmount(line.quantity) * savedAmount(line.unitAmount),
    0,
  );
  const subtotal =
    lineSubtotal > 0
      ? roundMoney(lineSubtotal)
      : roundMoney(foodOrder.totalAmount - taxAmount - tipAmount + discountAmount);

  return {
    subtotal,
    discountAmount: roundMoney(discountAmount),
    taxAmount: roundMoney(taxAmount),
    tipAmount: roundMoney(tipAmount),
    totalAmount: roundMoney(foodOrder.totalAmount),
  };
}

/**
 * Query. Sales, discounts, tax, tip, and how much of the book is paid.
 * Accounting uses this for the cards. Paid and unpaid stay split so a sale is not treated as cash in hand.
 */
export function summarizeAccounting(orders: FoodOrder[]): AccountingBook {
  return orders.reduce<AccountingBook>(
    (book, foodOrder) => {
      const finance = readInvoiceFinance(foodOrder);
      const paid = foodOrder.paidStatus === "paid";
      return {
        sales: roundMoney(book.sales + finance.totalAmount),
        discounts: roundMoney(book.discounts + finance.discountAmount),
        orderCount: book.orderCount + 1,
        tax: roundMoney(book.tax + finance.taxAmount),
        tip: roundMoney(book.tip + finance.tipAmount),
        paidTotal: roundMoney(book.paidTotal + (paid ? finance.totalAmount : 0)),
        unpaidTotal: roundMoney(book.unpaidTotal + (paid ? 0 : finance.totalAmount)),
      };
    },
    { sales: 0, discounts: 0, orderCount: 0, tax: 0, tip: 0, paidTotal: 0, unpaidTotal: 0 },
  );
}

export type SoldDish = {
  itemName: string;
  quantity: number;
};

/** Query. Dishes ordered most often, largest quantity first. Deleted invoices stay out. */
export function mostSoldFoods(orders: FoodOrder[]): SoldDish[] {
  const quantityByName = new Map<string, number>();
  orders
    .filter((foodOrder) => !foodOrder.deleted)
    .forEach((foodOrder) => {
      foodOrder.lines.forEach((line) => {
        const itemName = line.itemName.trim();
        if (!itemName) {
          return;
        }
        quantityByName.set(itemName, (quantityByName.get(itemName) ?? 0) + line.quantity);
      });
    });

  return [...quantityByName.entries()]
    .map(([itemName, quantity]) => ({ itemName, quantity }))
    .sort((leftDish, rightDish) => rightDish.quantity - leftDish.quantity || leftDish.itemName.localeCompare(rightDish.itemName))
    .slice(0, 8);
}

/** Query. The totals Dashboard, Reports, and Integrations show for one set of invoices. */
export function summarizeOrders(orders: FoodOrder[]): OrderSummary {
  const paidOrders = orders.filter((foodOrder) => foodOrder.paidStatus === "paid");
  const guestEmails = new Set(
    orders.map((foodOrder) => foodOrder.guestEmail.trim().toLowerCase()).filter((guestEmail) => guestEmail.length > 0),
  );
  const cashOrders = orders.filter((foodOrder) => foodOrder.paymentMethod === "cash");
  const cardOrders = orders.filter((foodOrder) => foodOrder.paymentMethod === "card");

  return {
    orderCount: orders.length,
    revenue: paidOrders.reduce((total, foodOrder) => total + foodOrder.totalAmount, 0),
    customerCount: guestEmails.size,
    cashTotal: cashOrders.reduce((total, foodOrder) => total + foodOrder.totalAmount, 0),
    cardTotal: cardOrders.reduce((total, foodOrder) => total + foodOrder.totalAmount, 0),
    cashCount: cashOrders.length,
    cardCount: cardOrders.length,
  };
}

export type DashboardChartMetric = "orders" | "revenue" | "customers";

export type DatedChartPoint = {
  orderedOn: string;
  value: number;
};

/**
 * Query. One bar per date for the dashboard chart, oldest first.
 * Orders counts every open invoice. Revenue sums paid invoices.
 * Customers counts distinct guest emails on that date.
 */
export function chartValuesByDate(orders: FoodOrder[], chartMetric: DashboardChartMetric): DatedChartPoint[] {
  const valuesByDate = new Map<string, number>();
  const guestsByDate = new Map<string, Set<string>>();

  orders.forEach((foodOrder) => {
    if (chartMetric === "orders") {
      valuesByDate.set(foodOrder.orderedOn, (valuesByDate.get(foodOrder.orderedOn) ?? 0) + 1);
      return;
    }

    if (chartMetric === "revenue") {
      if (foodOrder.paidStatus !== "paid") {
        return;
      }
      valuesByDate.set(foodOrder.orderedOn, (valuesByDate.get(foodOrder.orderedOn) ?? 0) + foodOrder.totalAmount);
      return;
    }

    const guestEmail = foodOrder.guestEmail.trim().toLowerCase();
    if (guestEmail.length === 0) {
      return;
    }
    const guestsOnDate = guestsByDate.get(foodOrder.orderedOn) ?? new Set<string>();
    guestsOnDate.add(guestEmail);
    guestsByDate.set(foodOrder.orderedOn, guestsOnDate);
  });

  const datedValues =
    chartMetric === "customers"
      ? [...guestsByDate.entries()].map(([orderedOn, guestsOnDate]) => ({ orderedOn, value: guestsOnDate.size }))
      : [...valuesByDate.entries()].map(([orderedOn, value]) => ({ orderedOn, value }));

  return datedValues.sort((leftPoint, rightPoint) => leftPoint.orderedOn.localeCompare(rightPoint.orderedOn));
}

export type ChartTableRow = {
  orderedOn: string;
  orderCount: number;
  revenue: number;
  customerCount: number;
};

/**
 * Query. One row per date for the chart download.
 * The same three counts the dashboard chart can draw, side by side, oldest first.
 */
export function chartTableByDate(orders: FoodOrder[]): ChartTableRow[] {
  const orderValues = new Map(chartValuesByDate(orders, "orders").map((chartPoint) => [chartPoint.orderedOn, chartPoint.value]));
  const revenueValues = new Map(chartValuesByDate(orders, "revenue").map((chartPoint) => [chartPoint.orderedOn, chartPoint.value]));
  const customerValues = new Map(
    chartValuesByDate(orders, "customers").map((chartPoint) => [chartPoint.orderedOn, chartPoint.value]),
  );
  const orderedDates = [...new Set([...orderValues.keys(), ...revenueValues.keys(), ...customerValues.keys()])].sort();

  return orderedDates.map((orderedOn) => ({
    orderedOn,
    orderCount: orderValues.get(orderedOn) ?? 0,
    revenue: revenueValues.get(orderedOn) ?? 0,
    customerCount: customerValues.get(orderedOn) ?? 0,
  }));
}

/**
 * Query. Every store on this lodge.
 * Older records only saved a lodge name, so that name becomes the first store.
 */
export function listLodgeStores(lodgeService: LodgeService): LodgeStore[] {
  return normalizeStores(lodgeService);
}

/**
 * Query. Whether a row stays visible for the store menu.
 * All keeps every row. A chosen store keeps rows saved on that store.
 * Rows saved before stores existed have no store id, so they stay with the first store.
 */
export function belongsToSelectedStore(
  recordStoreId: string | undefined,
  selectedStoreId: string,
  stores: LodgeStore[],
): boolean {
  if (selectedStoreId === "all") {
    return true;
  }
  const ownerStoreId = recordStoreId?.trim() || stores[0]?.id || "";
  return ownerStoreId === selectedStoreId;
}

/** Command. Renames the lodge and the store that still uses the previous name. */
export function renameLodge(lodgeService: LodgeService, lodgeName: string): LodgeService {
  const trimmedName = lodgeName.trim();
  if (!trimmedName || trimmedName.length > 40) {
    return lodgeService;
  }
  const previousName = lodgeService.lodgeName.trim();
  const currentStores = normalizeStores(lodgeService);
  const stores = currentStores.map((store, index) => {
    if (store.name === previousName || (index === 0 && currentStores.length === 1)) {
      return { ...store, name: trimmedName };
    }
    return store;
  });
  return { ...lodgeService, lodgeName: trimmedName, stores };
}

/** Helper. The portal path encoded in a table's QR code. Opening it lists every invoice for that table. */
export function tableAuditPath(tableId: string): string {
  return `/portal/tables/${encodeURIComponent(tableId)}/audit`;
}

/**
 * Query. Every invoice that was seated at this table, newest first.
 * Cleared and deleted invoices stay in the list so the QR audit can still name them.
 */
export function ordersForTable(lodgeService: LodgeService, tableId: string): FoodOrder[] {
  return lodgeService.orders
    .filter((foodOrder) => foodOrder.tableId === tableId)
    .sort((leftOrder, rightOrder) =>
      `${rightOrder.orderedOn} ${rightOrder.orderedAt}`.localeCompare(`${leftOrder.orderedOn} ${leftOrder.orderedAt}`),
    );
}

/** Query. The six tables that come with the lodge. Extra tables are only a name for a customer. */
export function isExistingTable(diningTable: DiningTable): boolean {
  return /^table-\d+$/.test(diningTable.id);
}

/** Helper. The order currently sitting at a table, or null when the table is free. */
export function liveOrderForTable(lodgeService: LodgeService, diningTable: DiningTable): FoodOrder | null {
  if (!diningTable.orderId) {
    return null;
  }
  return (
    lodgeService.orders.find(
      (foodOrder) => foodOrder.id === diningTable.orderId && !foodOrder.deleted,
    ) ?? null
  );
}

/**
 * Command. Adds an empty table. A blank name, a duplicate name, or a seat count
 * outside 1–20 leaves the floor unchanged.
 */
export function addDiningTable(lodgeService: LodgeService, tableName: string, seats: number): LodgeService {
  const trimmedName = tableName.trim();
  if (!isUsableTableName(trimmedName, lodgeService.tables) || !isUsableSeatCount(seats)) {
    return lodgeService;
  }

  const diningTable: DiningTable = {
    id: createMenuRecordId(),
    name: trimmedName,
    seats,
    status: "available",
    orderId: null,
  };

  return { ...lodgeService, tables: [...lodgeService.tables, diningTable] };
}

/**
 * Command. Removes a free table. An occupied table stays, and past invoices keep
 * the table name they were served under.
 */
export function removeDiningTable(lodgeService: LodgeService, tableId: string): LodgeService {
  const diningTable = lodgeService.tables.find((table) => table.id === tableId);
  if (!diningTable || diningTable.orderId || diningTable.status === "occupied") {
    return lodgeService;
  }

  return {
    ...lodgeService,
    tables: lodgeService.tables.filter((table) => table.id !== tableId),
    orders: lodgeService.orders.map((foodOrder) =>
      foodOrder.tableId === tableId ? { ...foodOrder, tableId: null } : foodOrder,
    ),
  };
}

/**
 * Command. Renames a table and the live invoice on it.
 * Older invoices keep the name they had when the party was seated.
 */
export function renameDiningTable(lodgeService: LodgeService, tableId: string, tableName: string): LodgeService {
  const trimmedName = tableName.trim();
  const diningTable = lodgeService.tables.find((table) => table.id === tableId);
  if (!diningTable || !isUsableTableName(trimmedName, lodgeService.tables.filter((table) => table.id !== tableId))) {
    return lodgeService;
  }

  return {
    ...lodgeService,
    tables: lodgeService.tables.map((table) => (table.id === tableId ? { ...table, name: trimmedName } : table)),
    orders: lodgeService.orders.map((foodOrder) =>
      foodOrder.id === diningTable.orderId ? { ...foodOrder, deliveryLabel: trimmedName } : foodOrder,
    ),
  };
}

/** Command. Holds an empty table. Seating it later still opens an invoice. */
export function reserveDiningTable(lodgeService: LodgeService, tableId: string): LodgeService {
  return {
    ...lodgeService,
    tables: lodgeService.tables.map((diningTable) =>
      diningTable.id === tableId && diningTable.status === "available" && !diningTable.orderId
        ? { ...diningTable, status: "reserved" }
        : diningTable,
    ),
  };
}

/** Command. Returns a reserved table to the floor. */
export function releaseDiningTable(lodgeService: LodgeService, tableId: string): LodgeService {
  return {
    ...lodgeService,
    tables: lodgeService.tables.map((diningTable) =>
      diningTable.id === tableId && diningTable.status === "reserved"
        ? { ...diningTable, status: "available" }
        : diningTable,
    ),
  };
}

/**
 * Command. Seats a free or reserved table and opens the matching dine-in invoice.
 * The invoice is what Food orders shows for that table.
 */
export function seatDiningTable(
  lodgeService: LodgeService,
  tableId: string,
  guestEmail: string,
  totalAmount: number,
  guestLanguage?: LanguageCode,
): LodgeService {
  const diningTable = lodgeService.tables.find((table) => table.id === tableId);
  const trimmedEmail = guestEmail.trim();
  if (!diningTable || diningTable.orderId || diningTable.status === "occupied") {
    return lodgeService;
  }
  if (trimmedEmail && !isValidEmailAddress(trimmedEmail)) {
    return lodgeService;
  }
  if (!Number.isFinite(totalAmount) || totalAmount < 0) {
    return lodgeService;
  }

  const now = new Date();
  const orderId = createMenuRecordId();
  const foodOrder: FoodOrder = {
    id: orderId,
    invoiceId: createInvoiceId(lodgeService.orders, now),
    guestEmail: trimmedEmail,
    paymentMethod: "cash",
    totalAmount: Math.round(totalAmount * 100) / 100,
    orderedOn: formatServiceDate(now),
    orderedAt: formatServiceTime(now),
    tableId,
    deliveryLabel: diningTable.name,
    deliveryKind: "table",
    diningKind: "dineIn",
    paidStatus: "unpaid",
    orderProgress: "received",
    guestLanguage: isLanguageCode(guestLanguage ?? "") ? guestLanguage : undefined,
    lines: [],
    deleted: false,
  };

  return {
    ...lodgeService,
    orders: [foodOrder, ...lodgeService.orders],
    tables: lodgeService.tables.map((table) =>
      table.id === tableId ? { ...table, status: "occupied", orderId } : table,
    ),
  };
}

/**
 * Command. Frees the table when the party leaves.
 * The invoice stays on Food orders with the table name it was served under.
 */
export function clearDiningTable(lodgeService: LodgeService, tableId: string): LodgeService {
  const diningTable = lodgeService.tables.find((table) => table.id === tableId);
  if (!diningTable || diningTable.status !== "occupied") {
    return lodgeService;
  }

  return {
    ...lodgeService,
    tables: lodgeService.tables.map((table) =>
      table.id === tableId ? { ...table, status: "available", orderId: null } : table,
    ),
  };
}

/**
 * Command. Moves a live invoice onto a free table.
 * The previous table becomes available, and the invoice label changes to the new table.
 */
export function moveFoodOrderToTable(lodgeService: LodgeService, orderId: string, tableId: string): LodgeService {
  const foodOrder = lodgeService.orders.find((order) => order.id === orderId);
  const nextTable = lodgeService.tables.find((table) => table.id === tableId);
  if (!foodOrder || foodOrder.deleted || !nextTable || nextTable.orderId || nextTable.status === "occupied") {
    return lodgeService;
  }

  return {
    ...lodgeService,
    tables: freeTableHoldingOrder(lodgeService.tables, orderId).map((table) =>
      table.id === tableId ? { ...table, status: "occupied", orderId } : table,
    ),
    orders: lodgeService.orders.map((order) =>
      order.id === orderId
        ? {
            ...order,
            tableId,
            deliveryLabel: nextTable.name,
            deliveryKind: "table",
            diningKind: "dineIn",
          }
        : order,
    ),
  };
}

/**
 * Command. Updates payment or progress on one invoice.
 * Completing an invoice does not free the table. Staff clear the table when the party leaves.
 */
export function patchFoodOrder(lodgeService: LodgeService, orderId: string, patch: OrderPatch): LodgeService {
  const definedPatch = Object.fromEntries(
    Object.entries(patch).filter((entry) => entry[1] !== undefined),
  ) as OrderPatch;

  return {
    ...lodgeService,
    orders: lodgeService.orders.map((foodOrder) =>
      foodOrder.id === orderId ? { ...foodOrder, ...definedPatch } : foodOrder,
    ),
  };
}

/**
 * Query. Open invoices for the email the guest used to sign in.
 * Deleted invoices stay out, so the update screen only talks about live orders.
 */
export function ordersForGuestEmail(lodgeService: LodgeService, emailAddress: string): FoodOrder[] {
  const normalizedEmail = emailAddress.trim().toLowerCase();
  if (!normalizedEmail) {
    return [];
  }
  return lodgeService.orders.filter(
    (foodOrder) => !foodOrder.deleted && foodOrder.guestEmail.trim().toLowerCase() === normalizedEmail,
  );
}

export type GuestOrderRequest = {
  tableId: string | null;
  guestEmail: string;
  paymentMethod: PaymentMethod;
  lines: OrderLine[];
  guestLanguage?: LanguageCode;
  tipAmount?: number;
};

/**
 * Command. Turns one scan's cart into its own invoice.
 * The customer supplies the email on that scan. A later scan places another invoice
 * and does not add dishes onto someone else's order. A free table is seated for this invoice.
 */
export function placeGuestOrder(lodgeService: LodgeService, request: GuestOrderRequest): LodgeService {
  const lines = usableOrderLines(request.lines);
  if (lines.length === 0) {
    return lodgeService;
  }

  const trimmedEmail = request.guestEmail.trim();
  if (!isValidEmailAddress(trimmedEmail)) {
    return lodgeService;
  }
  if (request.paymentMethod !== "cash" && request.paymentMethod !== "card") {
    return lodgeService;
  }
  const paymentSetup = normalizePaymentSetup(lodgeService.paymentSetup);
  if (request.paymentMethod === "cash" && !paymentSetup.cashEnabled) {
    return lodgeService;
  }
  if (request.paymentMethod === "card" && !paymentSetup.cardEnabled) {
    return lodgeService;
  }

  const subtotal = roundMoney(lines.reduce((total, line) => total + line.quantity * line.unitAmount, 0));
  const taxAmount = roundMoney((subtotal * normalizeTaxRate(lodgeService.taxRatePercent)) / 100);
  const tipAmount = roundMoney(Math.min(Math.max(savedAmount(request.tipAmount), 0), subtotal));
  const addedTotal = roundMoney(subtotal + taxAmount + tipAmount);
  const changedAt = new Date().toISOString();
  const diningTable = request.tableId
    ? lodgeService.tables.find((table) => table.id === request.tableId)
    : undefined;
  const tableIsFree = Boolean(diningTable && !diningTable.orderId && diningTable.status !== "occupied");
  const now = new Date();
  const orderId = createMenuRecordId();
  const foodOrder: FoodOrder = {
    id: orderId,
    invoiceId: createInvoiceId(lodgeService.orders, now),
    guestEmail: trimmedEmail,
    paymentMethod: request.paymentMethod,
    totalAmount: addedTotal,
    lines,
    orderedOn: formatServiceDate(now),
    orderedAt: formatServiceTime(now),
    tableId: diningTable?.id ?? null,
    deliveryLabel: diningTable?.name ?? "",
    deliveryKind: diningTable ? "table" : "pickup",
    diningKind: diningTable ? "dineIn" : "takeaway",
    paidStatus: "unpaid",
    orderProgress: "received",
    guestLanguage: isLanguageCode(request.guestLanguage ?? "") ? request.guestLanguage : undefined,
    discountAmount: 0,
    taxAmount,
    tipAmount,
    deleted: false,
    changedAt,
  };

  return {
    ...lodgeService,
    orders: [foodOrder, ...lodgeService.orders],
    tables:
      tableIsFree && diningTable
        ? lodgeService.tables.map((table) =>
            table.id === diningTable.id ? { ...table, status: "occupied", orderId, changedAt } : table,
          )
        : lodgeService.tables,
  };
}

export type GuestFeedbackInput = {
  guestName: string;
  guestEmail: string;
  tableName: string;
  rating: number;
  message: string;
};

/**
 * Command. Stores one guest feedback form on the shared record.
 * The dashboard count, Reports, and the Food orders feedback tab read this list.
 */
export function addGuestFeedback(lodgeService: LodgeService, input: GuestFeedbackInput): LodgeService {
  const message = input.message.trim();
  const guestName = input.guestName.trim();
  const guestEmail = input.guestEmail.trim();
  if (!message || message.length > 280 || guestName.length > 40) {
    return lodgeService;
  }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    return lodgeService;
  }
  if (guestEmail && !isValidEmailAddress(guestEmail)) {
    return lodgeService;
  }

  const now = new Date();
  const guestFeedback: GuestFeedback = {
    id: createMenuRecordId(),
    guestName,
    guestEmail,
    tableName: input.tableName.trim().slice(0, 40),
    rating: input.rating,
    message,
    sentOn: formatServiceDate(now),
    sentAt: formatServiceTime(now),
    changedAt: now.toISOString(),
  };

  return { ...lodgeService, feedbackNotes: [guestFeedback, ...lodgeService.feedbackNotes] };
}

/**
 * Command. Hides an invoice and frees the table that was serving it.
 * The table name stays on the invoice so Deleted Orders still shows where it sat.
 */
export function deleteFoodOrder(lodgeService: LodgeService, orderId: string): LodgeService {
  const foodOrder = lodgeService.orders.find((order) => order.id === orderId);
  if (!foodOrder || foodOrder.deleted) {
    return lodgeService;
  }

  return {
    ...lodgeService,
    orders: lodgeService.orders.map((order) => (order.id === orderId ? { ...order, deleted: true } : order)),
    tables: freeTableHoldingOrder(lodgeService.tables, orderId),
  };
}

/**
 * Command. Brings a deleted invoice back.
 * If its table is still free, the party is seated there again.
 * If another party has that table, the invoice returns without taking the table.
 */
export function restoreFoodOrder(lodgeService: LodgeService, orderId: string): LodgeService {
  const foodOrder = lodgeService.orders.find((order) => order.id === orderId);
  if (!foodOrder || !foodOrder.deleted) {
    return lodgeService;
  }

  const diningTable = foodOrder.tableId
    ? lodgeService.tables.find((table) => table.id === foodOrder.tableId)
    : undefined;
  const tableIsFree = Boolean(diningTable && !diningTable.orderId && diningTable.status !== "occupied");

  return {
    ...lodgeService,
    orders: lodgeService.orders.map((order) => (order.id === orderId ? { ...order, deleted: false } : order)),
    tables:
      tableIsFree && diningTable
        ? lodgeService.tables.map((table) =>
            table.id === diningTable.id ? { ...table, status: "occupied", orderId } : table,
          )
        : lodgeService.tables,
  };
}

/** Helper. The first floor a new lodge sees, including the invoices already on Food orders. */
export function createSeedService(): LodgeService {
  const tables: DiningTable[] = [
    { id: "table-1", name: "Galaxy Table 1", seats: 2, status: "available", orderId: null },
    { id: "table-2", name: "Galaxy Table 2", seats: 4, status: "occupied", orderId: "order-250122-300" },
    { id: "table-3", name: "Galaxy Table 3", seats: 2, status: "reserved", orderId: null },
    { id: "table-4", name: "Galaxy Table 4", seats: 4, status: "available", orderId: null },
    { id: "table-5", name: "Galaxy Table 5", seats: 6, status: "available", orderId: null },
    { id: "table-6", name: "Galaxy Table 6", seats: 4, status: "available", orderId: null },
  ];

  const orders: FoodOrder[] = [
    {
      id: "order-250122-300",
      invoiceId: "INVOICE-250122-0",
      guestEmail: "guest@example.com",
      paymentMethod: "cash",
      totalAmount: 300,
      orderedOn: "2025-01-22",
      orderedAt: "12:47",
      tableId: "table-2",
      deliveryLabel: "Galaxy Table 2",
      deliveryKind: "table",
      diningKind: "dineIn",
      paidStatus: "paid",
      orderProgress: "completed",
      lines: [],
      deleted: false,
    },
    {
      id: "order-250122-472",
      invoiceId: "INVOICE-250122-1",
      guestEmail: "guest@example.com",
      paymentMethod: "cash",
      totalAmount: 472.5,
      orderedOn: "2025-01-22",
      orderedAt: "12:13",
      tableId: null,
      deliveryLabel: "",
      deliveryKind: "pickup",
      diningKind: "takeaway",
      paidStatus: "paid",
      orderProgress: "completed",
      lines: [],
      deleted: false,
    },
    {
      id: "order-250122-800",
      invoiceId: "INVOICE-250122-2",
      guestEmail: "guest@example.com",
      paymentMethod: "cash",
      totalAmount: 800,
      orderedOn: "2025-01-22",
      orderedAt: "12:09",
      tableId: null,
      deliveryLabel: "",
      deliveryKind: "delivery",
      diningKind: "takeaway",
      paidStatus: "paid",
      orderProgress: "completed",
      lines: [],
      deleted: false,
    },
    {
      id: "order-250121-150",
      invoiceId: "INVOICE-250121-4",
      guestEmail: "guest@example.com",
      paymentMethod: "card",
      totalAmount: 150,
      orderedOn: "2025-01-21",
      orderedAt: "19:05",
      tableId: "table-4",
      deliveryLabel: "Galaxy Table 4",
      deliveryKind: "table",
      diningKind: "dineIn",
      paidStatus: "unpaid",
      orderProgress: "received",
      lines: [],
      deleted: true,
    },
  ];

  return normalizeLodgeProfile({
    lodgeName: "Galaxy Lodge",
    stores: [{ id: "store-lodge", name: "Galaxy Lodge" }],
    tables,
    orders,
    feedbackNotes: [],
    openingHours: defaultOpeningHours(),
    taxRatePercent: 15,
    promotions: [],
    paymentSetup: { cashEnabled: true, cardEnabled: true, cardTerminalName: "" },
    qrScanCount: 0,
  });
}

/**
 * Helper. The store list the menus read.
 * A saved list is kept. A record that only has a lodge name gets one store from that name.
 */
function normalizeStores(lodgeService: LodgeService): LodgeStore[] {
  const lodgeName = lodgeService.lodgeName?.trim() || "Galaxy Lodge";
  const savedStores = Array.isArray(lodgeService.stores) ? lodgeService.stores : [];
  const stores = savedStores
    .filter((store) => store && typeof store.id === "string" && store.id.trim() && typeof store.name === "string")
    .map((store) => ({ id: store.id.trim(), name: store.name.trim() }))
    .filter((store) => store.name.length > 0);

  if (stores.length === 0) {
    return [{ id: "store-lodge", name: lodgeName }];
  }

  if (stores.length === 1) {
    return [{ ...stores[0], name: lodgeName }];
  }

  return stores;
}

function isUsableTableName(tableName: string, tables: DiningTable[]): boolean {
  if (!tableName || tableName.length > 40) {
    return false;
  }
  return !tables.some((diningTable) => diningTable.name.toLowerCase() === tableName.toLowerCase());
}

function normalizeFeedbackNotes(notes: unknown): GuestFeedback[] {
  if (!Array.isArray(notes)) {
    return [];
  }

  return notes.flatMap((note) => {
    if (typeof note === "string") {
      const message = note.trim();
      if (!message) {
        return [];
      }
      return [
        {
          id: createMenuRecordId(),
          guestName: "",
          guestEmail: "",
          tableName: "",
          rating: 0,
          message: message.slice(0, 280),
          sentOn: "",
          sentAt: "",
        },
      ];
    }
    if (!note || typeof note !== "object") {
      return [];
    }

    const record = note as Partial<GuestFeedback>;
    if (typeof record.message !== "string" || !record.message.trim()) {
      return [];
    }
    const rating = Number(record.rating);
    return [
      {
        id: typeof record.id === "string" && record.id ? record.id : createMenuRecordId(),
        guestName: typeof record.guestName === "string" ? record.guestName.slice(0, 40) : "",
        guestEmail: typeof record.guestEmail === "string" ? record.guestEmail : "",
        tableName: typeof record.tableName === "string" ? record.tableName.slice(0, 40) : "",
        rating: Number.isInteger(rating) && rating >= 1 && rating <= 5 ? rating : 0,
        message: record.message.trim().slice(0, 280),
        sentOn: typeof record.sentOn === "string" ? record.sentOn : "",
        sentAt: typeof record.sentAt === "string" ? record.sentAt : "",
      },
    ];
  });
}

function usableOrderLines(lines: OrderLine[]): OrderLine[] {
  return lines
    .filter(
      (line) =>
        line.itemId.trim().length > 0 &&
        line.itemName.trim().length > 0 &&
        line.itemName.length <= 80 &&
        Number.isInteger(line.quantity) &&
        line.quantity >= 1 &&
        line.quantity <= 20 &&
        Number.isFinite(line.unitAmount) &&
        line.unitAmount >= 0,
    )
    .map((line) => ({
      itemId: line.itemId,
      itemName: line.itemName.trim(),
      quantity: line.quantity,
      unitAmount: roundMoney(line.unitAmount),
    }));
}

export function defaultOpeningHours(): OpeningDay[] {
  return ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day) => ({
    day,
    opens: "00:00",
    closes: "23:59",
  }));
}

/** Helper. Fills profile fields on a book saved before hours, tax, and promotions existed. */
export function normalizeLodgeProfile(lodgeService: LodgeService): LodgeService {
  return {
    ...lodgeService,
    openingHours: normalizeOpeningHours(lodgeService.openingHours),
    taxRatePercent: normalizeTaxRate(lodgeService.taxRatePercent),
    promotions: normalizePromotions(lodgeService.promotions),
    paymentSetup: normalizePaymentSetup(lodgeService.paymentSetup),
    qrScanCount: Number.isInteger(lodgeService.qrScanCount) && lodgeService.qrScanCount > 0 ? lodgeService.qrScanCount : 0,
  };
}

export function normalizeTaxRate(taxRatePercent: number | undefined): number {
  if (!Number.isFinite(taxRatePercent) || taxRatePercent === undefined || taxRatePercent < 0 || taxRatePercent > 100) {
    return 15;
  }
  return Math.round(taxRatePercent * 100) / 100;
}

export function normalizePaymentSetup(paymentSetup: PaymentSetup | undefined): PaymentSetup {
  return {
    cashEnabled: paymentSetup?.cashEnabled !== false,
    cardEnabled: paymentSetup?.cardEnabled !== false,
    cardTerminalName: (paymentSetup?.cardTerminalName ?? "").trim().slice(0, 80),
  };
}

function normalizeOpeningHours(openingHours: OpeningDay[] | undefined): OpeningDay[] {
  const defaults = defaultOpeningHours();
  if (!Array.isArray(openingHours) || openingHours.length === 0) {
    return defaults;
  }
  return defaults.map((defaultDay) => {
    const savedDay = openingHours.find((openingDay) => openingDay?.day === defaultDay.day);
    const opens = /^\d{2}:\d{2}$/.test(savedDay?.opens ?? "") ? savedDay!.opens : defaultDay.opens;
    const closes = /^\d{2}:\d{2}$/.test(savedDay?.closes ?? "") ? savedDay!.closes : defaultDay.closes;
    return { day: defaultDay.day, opens, closes };
  });
}

function normalizePromotions(promotions: LodgePromotion[] | undefined): LodgePromotion[] {
  if (!Array.isArray(promotions)) {
    return [];
  }
  return promotions
    .filter((promotion) => promotion && typeof promotion.id === "string" && typeof promotion.title === "string")
    .map((promotion) => ({
      id: promotion.id,
      title: promotion.title.trim().slice(0, 80),
      details: typeof promotion.details === "string" ? promotion.details.trim().slice(0, 280) : "",
      active: promotion.active !== false,
    }))
    .filter((promotion) => promotion.title.length > 0)
    .slice(0, 20);
}

function savedAmount(amount: number | undefined): number {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) {
    return 0;
  }
  return amount;
}

function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

function isUsableSeatCount(seats: number): boolean {
  return Number.isInteger(seats) && seats >= 1 && seats <= 20;
}

function freeTableHoldingOrder(tables: DiningTable[], orderId: string): DiningTable[] {
  return tables.map((diningTable) =>
    diningTable.orderId === orderId ? { ...diningTable, orderId: null, status: "available" } : diningTable,
  );
}

function createInvoiceId(orders: FoodOrder[], now: Date): string {
  const datePart = [
    String(now.getFullYear()).slice(2),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("");
  const invoicePrefix = `INVOICE-${datePart}-`;
  const usedNumbers = orders
    .map((foodOrder) =>
      foodOrder.invoiceId.startsWith(invoicePrefix) ? Number(foodOrder.invoiceId.slice(invoicePrefix.length)) : Number.NaN,
    )
    .filter((invoiceNumber) => Number.isInteger(invoiceNumber));
  const nextNumber = usedNumbers.length === 0 ? 0 : Math.max(...usedNumbers) + 1;
  return `${invoicePrefix}${nextNumber}`;
}

function formatServiceDate(now: Date): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function formatServiceTime(now: Date): string {
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}
