import { isValidEmailAddress } from "@/lib/emailAddress";
import type { MessageKey } from "@/lib/i18n/englishMessages";
import type { FoodOrder } from "@/lib/lodgeService";
import type { OrderLetterKind } from "@/lib/orderUpdateMessage";

export type OrderMailNotice = "sent" | "not_connected" | "failed" | "skipped";

/**
 * Client helper in src/lib.
 * Asks the server to mail the current stage to the email stored on this invoice.
 * The order stays saved even when the mailbox cannot accept the letter.
 */
export async function requestOrderUpdateMail(
  foodOrder: FoodOrder,
  lodgeName: string,
  letterKind: OrderLetterKind = foodOrder.orderProgress,
): Promise<OrderMailNotice> {
  const guestEmail = foodOrder.guestEmail.trim();
  if (foodOrder.deleted || !isValidEmailAddress(guestEmail)) {
    return "skipped";
  }

  try {
    const response = await fetch("/api/order-updates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guestEmail,
        invoiceId: foodOrder.invoiceId,
        lodgeName: lodgeName.trim() || "Galaxy Lodge",
        collectionPlace: foodOrder.deliveryLabel,
        orderProgress: foodOrder.orderProgress,
        letterKind,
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
      }),
    });
    const payload = (await response.json().catch(() => null)) as { sent?: boolean; reason?: string } | null;
    if (response.ok && payload?.sent === true) {
      return "sent";
    }
    if (payload?.reason === "not_connected") {
      return "not_connected";
    }
    return "failed";
  } catch {
    return "failed";
  }
}

/** Helper. The sentence that tells staff or the guest what happened to the letter. */
export function orderMailMessageKey(notice: Exclude<OrderMailNotice, "skipped">): MessageKey {
  if (notice === "sent") {
    return "orderMailSent";
  }
  if (notice === "not_connected") {
    return "orderMailNotConnected";
  }
  return "orderMailFailed";
}
