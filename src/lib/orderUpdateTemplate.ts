import type { MessageKey } from "@/lib/i18n/englishMessages";
import type { OrderProgress } from "@/lib/lodgeService";

type OrderUpdateTemplate = {
  subjectKey: MessageKey;
  bodyKey: MessageKey;
};

const orderUpdateTemplates: Record<OrderProgress, OrderUpdateTemplate> = {
  received: {
    subjectKey: "orderUpdatesReceivedSubject",
    bodyKey: "orderUpdatesReceivedBody",
  },
  preparing: {
    subjectKey: "orderUpdatesPreparingSubject",
    bodyKey: "orderUpdatesPreparingBody",
  },
  completed: {
    subjectKey: "orderUpdatesCompletedSubject",
    bodyKey: "orderUpdatesCompletedBody",
  },
};

/**
 * Helper in src/lib.
 * The lodge message for one preparation stage. The guest screen fills in the
 * lodge name, invoice, and collection place, then shows this wording.
 */
export function orderUpdateTemplate(orderProgress: OrderProgress): OrderUpdateTemplate {
  return orderUpdateTemplates[orderProgress];
}
