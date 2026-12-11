import {
  formatOrderTotal,
  type DiningKind,
  type FoodOrder,
  type OrderProgress,
  type PaymentMethod,
} from "@/lib/lodgeService";
import type { MessageKey } from "@/lib/i18n/englishMessages";
import { dictionaries } from "@/lib/i18n/translations";
import type { LanguageCode } from "@/lib/i18n/languages";
import { orderUpdateTemplate } from "@/lib/orderUpdateTemplate";

export type OrderUpdateLine = {
  itemName: string;
  quantity: number;
  unitAmount?: number;
};

/**
 * The fields the mail route accepts after it has checked them.
 * The guest address is the one stored on the invoice, not a separate contact.
 */
export type OrderLetterKind = OrderProgress | "successful";

export type OrderUpdateMailInput = {
  guestEmail: string;
  invoiceId: string;
  lodgeName: string;
  collectionPlace: string;
  orderProgress: OrderProgress;
  /** successful is the payment letter. A stage letter uses orderProgress. */
  letterKind?: OrderLetterKind;
  languageCode: LanguageCode;
  lines: OrderUpdateLine[];
  totalAmount: number;
  taxAmount?: number;
  tipAmount?: number;
  discountAmount?: number;
  paymentMethod?: PaymentMethod;
  diningKind?: DiningKind;
};

/**
 * Helper. The letter fields for one saved invoice.
 * The guest-order route uses this so the customer letter matches the book,
 * including quantities, prices, tax, tip, and where the order is collected.
 */
export function mailInputFromFoodOrder(foodOrder: FoodOrder, lodgeName: string): OrderUpdateMailInput {
  return {
    guestEmail: foodOrder.guestEmail.trim(),
    invoiceId: foodOrder.invoiceId,
    lodgeName: lodgeName.trim() || "Galaxy Lodge",
    collectionPlace: foodOrder.deliveryLabel.trim(),
    orderProgress: foodOrder.orderProgress,
    languageCode: foodOrder.guestLanguage ?? "en",
    lines: foodOrder.lines.map((line) => ({
      itemName: line.itemName,
      quantity: line.quantity,
      unitAmount: line.unitAmount,
    })),
    totalAmount: foodOrder.totalAmount,
    taxAmount: foodOrder.taxAmount ?? 0,
    tipAmount: foodOrder.tipAmount ?? 0,
    discountAmount: foodOrder.discountAmount ?? 0,
    paymentMethod: foodOrder.paymentMethod,
    diningKind: foodOrder.diningKind,
  };
}

export type OrderUpdateMessage = {
  subject: string;
  text: string;
  html: string;
};

/**
 * Helper in src/lib.
 * Builds the lodge message for one preparation stage from the same wording
 * the guest screen shows. The route sends this. The browser does not.
 */
export function buildOrderUpdateMessage(input: OrderUpdateMailInput): OrderUpdateMessage {
  const dictionary = dictionaries[input.languageCode];
  const letterKind = input.letterKind ?? input.orderProgress;
  const stageTemplate = orderUpdateTemplate(input.orderProgress);
  const place =
    input.collectionPlace.trim() ||
    (input.diningKind === "dineIn" ? dictionary.noTableChoice : dictionary.takeaway);
  const values: Record<string, string> = {
    lodge: input.lodgeName,
    invoice: input.invoiceId,
    place,
    email: input.guestEmail,
  };

  const subject =
    letterKind === "successful"
      ? fillTemplate(dictionary.orderUpdatesSuccessfulSubject, values)
      : fillTemplate(dictionary[stageTemplate.subjectKey], values);
  const paragraphs =
    letterKind === "successful"
      ? [fillTemplate(dictionary.orderUpdatesSuccessfulBody, values)]
      : input.orderProgress === "received"
        ? [
            fillTemplate(dictionary.orderUpdatesThanksBody, values),
            fillTemplate(dictionary.orderUpdatesReceivedBody, values),
          ]
        : [fillTemplate(dictionary[stageTemplate.bodyKey], values)];

  const dishLines = input.lines.map((line) => formatDishLine(line));
  const moneyLines = formatMoneyLines(input, dictionary);
  const stageLine =
    letterKind === "successful"
      ? `${dictionary.paid} · ${formatOrderTotal(input.totalAmount)}`
      : `${dictionary[input.orderProgress as MessageKey]} · ${formatOrderTotal(input.totalAmount)}`;
  const text = [
    dictionary.orderUpdatesSignOff,
    "",
    subject,
    "",
    ...paragraphs,
    ...(dishLines.length > 0 ? ["", ...dishLines] : []),
    ...(moneyLines.length > 0 ? ["", ...moneyLines] : []),
    "",
    stageLine,
  ].join("\n");

  return {
    subject,
    text,
    html: renderMessageHtml(
      input.languageCode,
      dictionary.orderUpdatesSignOff,
      subject,
      paragraphs,
      dishLines,
      moneyLines,
      stageLine,
    ),
  };
}

/** Helper. One dish on the receipt, with its line amount when the price was saved. */
function formatDishLine(line: OrderUpdateLine): string {
  if (typeof line.unitAmount !== "number") {
    return `${line.quantity} × ${line.itemName}`;
  }
  return `${line.quantity} × ${line.itemName} — ${formatOrderTotal(roundMoney(line.quantity * line.unitAmount))}`;
}

/** Helper. Tax, tip, discount, and how the guest is paying. The total stays on the stage line. */
function formatMoneyLines(
  input: OrderUpdateMailInput,
  dictionary: (typeof dictionaries)[OrderUpdateMailInput["languageCode"]],
): string[] {
  const lines: string[] = [];
  const pricedLines = input.lines.filter((line) => typeof line.unitAmount === "number");
  if (pricedLines.length === input.lines.length && pricedLines.length > 0) {
    const subtotal = roundMoney(
      pricedLines.reduce((total, line) => total + line.quantity * (line.unitAmount ?? 0), 0),
    );
    lines.push(`${dictionary.accountingSubtotal} · ${formatOrderTotal(subtotal)}`);
  }
  if (typeof input.discountAmount === "number" && input.discountAmount > 0) {
    lines.push(`${dictionary.accountingDiscounts} · ${formatOrderTotal(input.discountAmount)}`);
  }
  if (typeof input.taxAmount === "number" && input.taxAmount > 0) {
    lines.push(`${dictionary.totalTax} · ${formatOrderTotal(input.taxAmount)}`);
  }
  if (typeof input.tipAmount === "number" && input.tipAmount > 0) {
    lines.push(`${dictionary.totalTip} · ${formatOrderTotal(input.tipAmount)}`);
  }
  if (input.paymentMethod === "cash" || input.paymentMethod === "card") {
    lines.push(dictionary[input.paymentMethod]);
  }
  return lines;
}

/** Helper. Money on a receipt is kept to cents. */
function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/** Helper. Replaces {lodge}, {invoice}, {place}, and {email} in one stored sentence. */
function fillTemplate(template: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (text, [token, value]) => text.replaceAll(`{${token}}`, value),
    template,
  );
}

/** Helper. A short HTML letter so the same wording is readable in a mail app. */
function renderMessageHtml(
  languageCode: LanguageCode,
  signOff: string,
  subject: string,
  paragraphs: string[],
  dishLines: string[],
  moneyLines: string[],
  stageLine: string,
): string {
  const direction = languageCode === "ar" ? "rtl" : "ltr";
  const paragraphHtml = paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("");
  const dishesHtml =
    dishLines.length === 0
      ? ""
      : `<ul>${dishLines.map((dishLine) => `<li>${escapeHtml(dishLine)}</li>`).join("")}</ul>`;
  const moneyHtml = moneyLines.map((moneyLine) => `<p>${escapeHtml(moneyLine)}</p>`).join("");

  return [
    `<!doctype html><html lang="${languageCode}" dir="${direction}"><body>`,
    `<p>${escapeHtml(signOff)}</p>`,
    `<h1>${escapeHtml(subject)}</h1>`,
    paragraphHtml,
    dishesHtml,
    moneyHtml,
    `<p><strong>${escapeHtml(stageLine)}</strong></p>`,
    "</body></html>",
  ].join("");
}

/** Helper. Keeps a dish name or lodge name from being read as HTML. */
function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
