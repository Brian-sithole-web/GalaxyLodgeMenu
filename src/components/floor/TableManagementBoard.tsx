"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { MessageKey } from "@/lib/i18n/englishMessages";
import { isValidEmailAddress } from "@/lib/emailAddress";
import {
  addDiningTable,
  clearDiningTable,
  formatOrderTotal,
  isExistingTable,
  liveOrderForTable,
  patchFoodOrder,
  releaseDiningTable,
  removeDiningTable,
  reserveDiningTable,
  seatDiningTable,
  tableAuditPath,
  type DiningTable,
  type FoodOrder,
  type OrderProgress,
  type TableStatus,
} from "@/lib/lodgeService";
import { useLodgeService } from "@/components/floor/useLodgeService";
import { orderMailMessageKey, requestOrderUpdateMail, type OrderMailNotice } from "@/lib/requestOrderUpdateMail";

const statusLabelKeys: Record<TableStatus, MessageKey> = {
  available: "tableAvailable",
  occupied: "tableOccupied",
  reserved: "tableReserved",
};

const orderProgressKeys: Record<OrderProgress, MessageKey> = {
  received: "received",
  preparing: "preparing",
  completed: "completed",
};

const extraTableSeats = 4;

/**
 * Client screen in src/components/floor.
 * The lodge floor. Each card is one table. Seating opens an invoice,
 * and clearing frees the table without deleting that invoice.
 */
export function TableManagementBoard() {
  const { t, languageCode } = useLanguage();
  const { lodgeService, saveLodgeService } = useLodgeService();
  const [tableName, setTableName] = useState("");
  const [formError, setFormError] = useState("");
  const [orderMailNotice, setOrderMailNotice] = useState<OrderMailNotice | "">("");
  const [orderMailAddress, setOrderMailAddress] = useState("");
  const [seatTableId, setSeatTableId] = useState<string | null>(null);
  const [guestEmail, setGuestEmail] = useState("");
  const [openingTotal, setOpeningTotal] = useState("");
  const [seatError, setSeatError] = useState("");

  const tables = lodgeService?.tables ?? [];
  const availableCount = tables.filter((diningTable) => diningTable.status === "available").length;
  const occupiedCount = tables.filter((diningTable) => diningTable.status === "occupied").length;
  const reservedCount = tables.filter((diningTable) => diningTable.status === "reserved").length;
  const seatTable = tables.find((diningTable) => diningTable.id === seatTableId) ?? null;

  /** Event handler. Names an extra table. The name is how later status updates find that customer. */
  function handleAddTable(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (!lodgeService) {
      return;
    }

    const trimmedName = tableName.trim();
    if (!trimmedName) {
      setFormError(t("enterTableName"));
      return;
    }
    if (tables.some((diningTable) => diningTable.name.toLowerCase() === trimmedName.toLowerCase())) {
      setFormError(t("tableNameTaken"));
      return;
    }

    setFormError("");
    saveLodgeService(addDiningTable(lodgeService, trimmedName, extraTableSeats));
    setTableName("");
  }

  /** Event handler. Writes the customer's order status onto the shared invoice, then mails that stage. */
  function updateCustomerStatus(orderId: string, orderProgress: OrderProgress) {
    if (!lodgeService) {
      return;
    }
    const currentOrder = lodgeService.orders.find((foodOrder) => foodOrder.id === orderId);
    if (!currentOrder || currentOrder.deleted || currentOrder.orderProgress === orderProgress) {
      return;
    }
    const nextService = patchFoodOrder(lodgeService, orderId, { orderProgress });
    saveLodgeService(nextService);
    const updatedOrder = nextService.orders.find((foodOrder) => foodOrder.id === orderId);
    if (!updatedOrder) {
      return;
    }
    publishOrderMail(updatedOrder, nextService.lodgeName);
  }

  /** Helper. Asks the server to mail this stage to the email already stored on the invoice. */
  function publishOrderMail(foodOrder: FoodOrder, lodgeName: string) {
    setOrderMailAddress(foodOrder.guestEmail.trim());
    setOrderMailNotice("");
    void requestOrderUpdateMail(foodOrder, lodgeName).then((notice) => {
      if (notice !== "skipped") {
        setOrderMailNotice(notice);
      }
    });
  }

  /** Event handler. Opens the seat dialog for one free or reserved table. */
  function openSeatDialog(tableId: string) {
    setSeatTableId(tableId);
    setGuestEmail("");
    setOpeningTotal("");
    setSeatError("");
  }

  /** Event handler. Seats the party and writes the new invoice onto the shared record. */
  function handleSeatParty(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (!lodgeService || !seatTable) {
      return;
    }

    const trimmedEmail = guestEmail.trim();
    if (trimmedEmail && !isValidEmailAddress(trimmedEmail)) {
      setSeatError(t("enterValidEmail"));
      return;
    }

    const totalAmount = openingTotal.trim() === "" ? 0 : Number(openingTotal);
    if (!Number.isFinite(totalAmount) || totalAmount < 0) {
      setSeatError(t("enterOpeningTotal"));
      return;
    }

    setSeatError("");
    const previousOrderId = lodgeService.orders[0]?.id;
    const nextService = seatDiningTable(lodgeService, seatTable.id, trimmedEmail, totalAmount, languageCode);
    saveLodgeService(nextService);
    const placedOrder = nextService.orders[0];
    if (placedOrder && placedOrder.id !== previousOrderId) {
      publishOrderMail(placedOrder, nextService.lodgeName);
    }
    setSeatTableId(null);
  }

  return (
    <div className="table-management">
      <header className="dashboard-intro">
        <div>
          <h2>
            {t("tableManagement")}
            <CheckMark />
          </h2>
          <p>{t("tableManagementSummary")}</p>
          {orderMailNotice && orderMailNotice !== "skipped" ? (
            <p className="order-mail-notice">{t(orderMailMessageKey(orderMailNotice), { email: orderMailAddress })}</p>
          ) : null}
        </div>
      </header>

      <section className="table-summary" aria-label={t("floorSummary")}>
        <p>
          <span className="table-count available">{availableCount}</span>
          {t("tableAvailable")}
        </p>
        <p>
          <span className="table-count occupied">{occupiedCount}</span>
          {t("tableOccupied")}
        </p>
        <p>
          <span className="table-count reserved">{reservedCount}</span>
          {t("tableReserved")}
        </p>
      </section>

      <form className="table-add" onSubmit={handleAddTable}>
        <p className="table-add-hint">{t("addTableHint")}</p>
        <label>
          {t("tableName")}
          <input
            value={tableName}
            onChange={(changeEvent) => setTableName(changeEvent.target.value)}
            placeholder={t("tableName")}
          />
        </label>
        <button type="submit" className="table-primary">
          {t("addTable")}
        </button>
        {formError ? <p className="table-form-error">{formError}</p> : null}
      </form>

      <section className="table-floor" aria-label={t("tableManagement")}>
        {tables.map((diningTable) => {
          const liveOrder = lodgeService ? liveOrderForTable(lodgeService, diningTable) : null;
          return (
            <TableCard
              key={diningTable.id}
              diningTable={diningTable}
              liveOrder={liveOrder}
              canRemove={!isExistingTable(diningTable)}
              onSeat={() => openSeatDialog(diningTable.id)}
              onReserve={() => lodgeService && saveLodgeService(reserveDiningTable(lodgeService, diningTable.id))}
              onRelease={() => lodgeService && saveLodgeService(releaseDiningTable(lodgeService, diningTable.id))}
              onClear={() => lodgeService && saveLodgeService(clearDiningTable(lodgeService, diningTable.id))}
              onRemove={() => lodgeService && saveLodgeService(removeDiningTable(lodgeService, diningTable.id))}
              onOrderProgress={(orderProgress) => {
                if (liveOrder) {
                  updateCustomerStatus(liveOrder.id, orderProgress);
                }
              }}
            />
          );
        })}
      </section>

      {seatTable ? (
        <div className="dialog-backdrop" role="presentation" onClick={() => setSeatTableId(null)}>
          <form
            className="dialog-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="seat-table-title"
            onClick={(clickEvent) => clickEvent.stopPropagation()}
            onSubmit={handleSeatParty}
          >
            <div className="dialog-header">
              <h2 id="seat-table-title">
                {t("seatGuests")} · {seatTable.name}
              </h2>
              <button type="button" className="toolbar-icon-button" aria-label={t("close")} onClick={() => setSeatTableId(null)}>
                ×
              </button>
            </div>
            <div className="dialog-body">
              <label className="field">
                <span className="field-label">{t("email")}</span>
                <input
                  className="field-input"
                  value={guestEmail}
                  onChange={(changeEvent) => setGuestEmail(changeEvent.target.value)}
                  placeholder="guest@example.com"
                />
              </label>
              <label className="field">
                <span className="field-label">{t("openingTotal")}</span>
                <input
                  className="field-input"
                  value={openingTotal}
                  inputMode="decimal"
                  onChange={(changeEvent) => setOpeningTotal(changeEvent.target.value)}
                  placeholder="0.00"
                />
              </label>
              {seatError ? <p className="table-form-error">{seatError}</p> : null}
            </div>
            <div className="dialog-footer">
              <button type="button" className="table-secondary" onClick={() => setSeatTableId(null)}>
                {t("cancel")}
              </button>
              <button type="submit" className="table-primary">
                {t("seatGuests")}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

type TableCardProps = {
  diningTable: DiningTable;
  liveOrder: FoodOrder | null;
  canRemove: boolean;
  onSeat: () => void;
  onReserve: () => void;
  onRelease: () => void;
  onClear: () => void;
  onRemove: () => void;
  onOrderProgress: (orderProgress: OrderProgress) => void;
};

/**
 * Presentational component in src/components/floor/TableManagementBoard.tsx.
 * One table on the floor. An occupied table shows the customer and their order status.
 */
function TableCard({
  diningTable,
  liveOrder,
  canRemove,
  onSeat,
  onReserve,
  onRelease,
  onClear,
  onRemove,
  onOrderProgress,
}: TableCardProps) {
  const { t } = useLanguage();

  return (
    <article className={`table-card ${diningTable.status}`}>
      <header>
        <h3>{diningTable.name}</h3>
        <span className={`table-status ${diningTable.status}`}>{t(statusLabelKeys[diningTable.status])}</span>
      </header>
      {isExistingTable(diningTable) ? (
        <p className="table-seats">
          {diningTable.seats} {t("seats")}
        </p>
      ) : null}
      {liveOrder ? (
        <>
          <p className="table-customer">
            <span>{t("tableCustomer")}</span>
            <span>{liveOrder.guestEmail || diningTable.name}</span>
          </p>
          <p className="table-invoice">
            <span>{liveOrder.invoiceId}</span>
            <span>{formatOrderTotal(liveOrder.totalAmount)}</span>
          </p>
          <label className="table-order-status">
            {t("orderStatus")}
            <select
              value={liveOrder.orderProgress}
              aria-label={`${diningTable.name} ${t("orderStatus")}`}
              onChange={(changeEvent) => onOrderProgress(changeEvent.target.value as OrderProgress)}
            >
              {(Object.keys(orderProgressKeys) as OrderProgress[]).map((orderProgress) => (
                <option key={orderProgress} value={orderProgress}>
                  {t(orderProgressKeys[orderProgress])}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : null}
      <div className="table-card-actions">
        <Link className="table-link" href={tableAuditPath(diningTable.id)}>
          {t("tableHistory")}
        </Link>
        {diningTable.status === "occupied" ? (
          <>
            {liveOrder ? (
              <Link className="table-link" href={`/portal/orders?invoice=${encodeURIComponent(liveOrder.invoiceId)}`}>
                {t("openOrder")}
              </Link>
            ) : null}
            <button type="button" className="table-secondary" onClick={onClear}>
              {t("clearTable")}
            </button>
          </>
        ) : null}
        {diningTable.status === "reserved" ? (
          <>
            <button type="button" className="table-primary" onClick={onSeat}>
              {t("seatGuests")}
            </button>
            <button type="button" className="table-secondary" onClick={onRelease}>
              {t("releaseTable")}
            </button>
          </>
        ) : null}
        {diningTable.status === "available" ? (
          <>
            <button type="button" className="table-primary" onClick={onSeat}>
              {t("seatGuests")}
            </button>
            <button type="button" className="table-secondary" onClick={onReserve}>
              {t("reserveTable")}
            </button>
            {canRemove ? (
              <button type="button" className="order-action delete table-remove" aria-label={t("removeTable")} onClick={onRemove}>
                {t("removeTable")}
              </button>
            ) : null}
          </>
        ) : null}
      </div>
    </article>
  );
}

/** Presentational helper. Teal circle with a check beside the page title. */
function CheckMark() {
  return (
    <svg className="info-mark" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="8" fill="#14b8a6" />
      <path
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4.4 8.2 6.7 10.4 11.6 5.6"
      />
    </svg>
  );
}
