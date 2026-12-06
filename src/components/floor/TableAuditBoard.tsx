"use client";

import Link from "next/link";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { MessageKey } from "@/lib/i18n/englishMessages";
import {
  formatOrderTotal,
  ordersForTable,
  type OrderProgress,
  type PaidStatus,
} from "@/lib/lodgeService";
import { useLodgeService } from "@/components/floor/useLodgeService";

const paidStatusKeys: Record<PaidStatus, MessageKey> = {
  paid: "paid",
  unpaid: "unpaid",
};

const orderProgressKeys: Record<OrderProgress, MessageKey> = {
  completed: "completed",
  preparing: "preparing",
  received: "received",
};

type TableAuditBoardProps = {
  tableId: string;
};

/**
 * Client screen in src/components/floor.
 * The history screen opened from a table card. It lists every invoice seated at that table,
 * including ones that were cleared or deleted, so staff can see what the table ordered.
 */
export function TableAuditBoard({ tableId }: TableAuditBoardProps) {
  const { t } = useLanguage();
  const { lodgeService } = useLodgeService();
  const diningTable = lodgeService?.tables.find((table) => table.id === tableId) ?? null;
  const tableOrders = lodgeService ? ordersForTable(lodgeService, tableId) : [];

  return (
    <div className="table-audit">
      <header className="dashboard-intro">
        <div>
          <h2>{diningTable ? diningTable.name : t("tableAudit")}</h2>
          <p>{t("tableAuditSummary")}</p>
        </div>
        <Link className="table-secondary" href="/portal/tables">
          {t("backToTables")}
        </Link>
      </header>

      {!lodgeService ? null : !diningTable ? (
        <p className="table-form-error">{t("tableMissing")}</p>
      ) : (
        <section className="table-audit-layout">
          <article className="table-audit-list" aria-label={t("tableAudit")}>
            <h3>
              {t("auditCount", { count: tableOrders.length })}
            </h3>
            {tableOrders.length === 0 ? (
              <p>{t("noTableOrders")}</p>
            ) : (
              <ul>
                {tableOrders.map((foodOrder) => {
                  const live = foodOrder.id === diningTable.orderId && !foodOrder.deleted;
                  return (
                    <li key={foodOrder.id} className={live ? "live" : undefined}>
                      <Link href={`/portal/orders?invoice=${encodeURIComponent(foodOrder.invoiceId)}`}>
                        {foodOrder.invoiceId}
                      </Link>
                      <span>
                        {foodOrder.orderedOn} · {foodOrder.orderedAt}
                      </span>
                      <span>{formatOrderTotal(foodOrder.totalAmount)}</span>
                      <span>
                        {t(paidStatusKeys[foodOrder.paidStatus])} · {t(orderProgressKeys[foodOrder.orderProgress])}
                      </span>
                      {foodOrder.deleted ? <span className="audit-deleted">{t("invoiceDeleted")}</span> : null}
                      {live ? <span className="audit-live">{t("tableOccupied")}</span> : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </article>
        </section>
      )}
    </div>
  );
}
