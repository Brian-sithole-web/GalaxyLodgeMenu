import { formatOrderTotal, type OrderProgress } from "@/lib/lodgeService";
import type { MessageKey } from "@/lib/i18n/englishMessages";
import { dictionaries } from "@/lib/i18n/translations";
import type { LanguageCode } from "@/lib/i18n/languages";
import { orderUpdateTemplate } from "@/lib/orderUpdateTemplate";

export type OrderUpdateLine = {
  itemName: string;
  quantity: number;
};

/**
 * The fields the mail route accepts after it has checked them.
 * The guest address is the one stored on the invoice, not a separate contact.
 */
export type OrderUpdateMailInput = {
  guestEmail: string;
  invoiceId: string;
  lodgeName: string;
  collectionPlace: string;
  orderProgress: OrderProgress;
  languageCode: LanguageCode;
  lines: OrderUpdateLine[];
  totalAmount: number;
};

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
  const stageTemplate = orderUpdateTemplate(input.orderProgress);
  const values: Record<string, string> = {
    lodge: input.lodgeName,
    invoice: input.invoiceId,
    place: input.collectionPlace || dictionary.noTableChoice,
    email: input.guestEmail,
  };

  const subject =
    input.orderProgress === "received"
      ? fillTemplate(dictionary.orderUpdatesThanksSubject, values)
      : fillTemplate(dictionary[stageTemplate.subjectKey], values);

  const paragraphs =
    input.orderProgress === "received"
      ? [
          fillTemplate(dictionary.orderUpdatesThanksBody, values),
          fillTemplate(dictionary.orderUpdatesReceivedBody, values),
        ]
      : [fillTemplate(dictionary[stageTemplate.bodyKey], values)];

  const dishLines = input.lines.map((line) => `${line.quantity} × ${line.itemName}`);
  const stageLine = `${dictionary[input.orderProgress as MessageKey]} · ${formatOrderTotal(input.totalAmount)}`;
  const text = [
    dictionary.orderUpdatesSignOff,
    "",
    subject,
    "",
    ...paragraphs,
    ...(dishLines.length > 0 ? ["", ...dishLines] : []),
    "",
    stageLine,
  ].join("\n");

  return {
    subject,
    text,
    html: renderMessageHtml(input.languageCode, dictionary.orderUpdatesSignOff, subject, paragraphs, dishLines, stageLine),
  };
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
  stageLine: string,
): string {
  const direction = languageCode === "ar" ? "rtl" : "ltr";
  const paragraphHtml = paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("");
  const dishesHtml =
    dishLines.length === 0
      ? ""
      : `<ul>${dishLines.map((dishLine) => `<li>${escapeHtml(dishLine)}</li>`).join("")}</ul>`;

  return [
    `<!doctype html><html lang="${languageCode}" dir="${direction}"><body>`,
    `<p>${escapeHtml(signOff)}</p>`,
    `<h1>${escapeHtml(subject)}</h1>`,
    paragraphHtml,
    dishesHtml,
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
