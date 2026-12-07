"use client";

import { useEffect, useId, useRef, useState } from "react";
import { NeedHelpButton } from "@/components/auth/NeedHelpButton";
import { IntroActions } from "@/components/portal/IntroActions";
import { useLodgeService } from "@/components/floor/useLodgeService";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import {
  belongsToSelectedStore,
  listLodgeStores,
  readInvoiceFinance,
  summarizeAccounting,
  type FoodOrder,
} from "@/lib/lodgeService";

/**
 * Client screen in src/components/portal.
 * The accounting book. The cards and the invoice table read the same open invoices as Food orders,
 * limited to the chosen store and dates. Paid and unpaid stay visible so a sale is not confused with cash received.
 */
export function AccountingBoard() {
  const { t } = useLanguage();
  const { lodgeService } = useLodgeService();
  const [selectedStoreId, setSelectedStoreId] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [rangeOpen, setRangeOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const rangeRef = useRef<HTMLDivElement>(null);
  const downloadRef = useRef<HTMLDivElement>(null);
  const downloadMenuId = useId();

  useEffect(() => {
    const today = new Date();
    const rangeEnd = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const rangeStart = new Date(rangeEnd);
    rangeStart.setDate(rangeEnd.getDate() - 6);
    setStartDate(formatDateKey(rangeStart));
    setEndDate(formatDateKey(rangeEnd));
  }, []);

  useEffect(() => {
    if (!rangeOpen && !downloadOpen) {
      return;
    }

    /** Event handler. Closes the date box or the download menu when the pointer lands outside it. */
    function handlePointerDown(pointerEvent: PointerEvent) {
      const target = pointerEvent.target as Node;
      if (rangeOpen && !rangeRef.current?.contains(target)) {
        setRangeOpen(false);
      }
      if (downloadOpen && !downloadRef.current?.contains(target)) {
        setDownloadOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [rangeOpen, downloadOpen]);

  const stores = lodgeService ? listLodgeStores(lodgeService) : [];
  const ledgerOrders = (lodgeService?.orders ?? [])
    .filter((foodOrder) => !foodOrder.deleted)
    .filter((foodOrder) => belongsToSelectedStore(foodOrder.storeId, selectedStoreId, stores))
    .filter((foodOrder) => orderFallsInRange(foodOrder, startDate, endDate))
    .sort((leftOrder, rightOrder) =>
      `${rightOrder.orderedOn} ${rightOrder.orderedAt}`.localeCompare(`${leftOrder.orderedOn} ${leftOrder.orderedAt}`),
    );
  const accountingBook = summarizeAccounting(ledgerOrders);
  const rangeLabel =
    startDate && endDate ? `${formatDisplayDate(startDate)} - ${formatDisplayDate(endDate)}` : "";

  /** Event handler. Saves the invoice book in the current store and dates as a spreadsheet. */
  function downloadLedger() {
    const header = [
      t("invoiceId"),
      t("paymentMethod"),
      t("accountingStatus"),
      t("accountingSubtotal"),
      t("accountingDiscounts"),
      t("accountingTax"),
      t("accountingTip"),
      t("columnTotal"),
      t("orderDate"),
    ];
    const summaryRows = [
      [t("totalSales"), accountingBook.sales.toFixed(2)],
      [t("totalDiscounts"), accountingBook.discounts.toFixed(2)],
      [t("accountingOrders"), String(accountingBook.orderCount)],
      [t("totalTax"), accountingBook.tax.toFixed(2)],
      [t("totalTip"), accountingBook.tip.toFixed(2)],
      [t("paid"), accountingBook.paidTotal.toFixed(2)],
      [t("unpaid"), accountingBook.unpaidTotal.toFixed(2)],
    ];
    const invoiceRows = ledgerOrders.map((foodOrder) => {
      const finance = readInvoiceFinance(foodOrder);
      return [
        foodOrder.invoiceId,
        t(foodOrder.paymentMethod === "card" ? "card" : "cash"),
        t(foodOrder.paidStatus === "paid" ? "paid" : "unpaid"),
        finance.subtotal.toFixed(2),
        finance.discountAmount.toFixed(2),
        finance.taxAmount.toFixed(2),
        finance.tipAmount.toFixed(2),
        finance.totalAmount.toFixed(2),
        formatDisplayDate(foodOrder.orderedOn),
      ];
    });
    const csvText = [...summaryRows, [], header, ...invoiceRows]
      .map((row) => row.map(csvCell).join(","))
      .join("\n");
    const fileUrl = URL.createObjectURL(new Blob([csvText], { type: "text/csv;charset=utf-8" }));
    const downloadLink = document.createElement("a");
    downloadLink.href = fileUrl;
    downloadLink.download = "accounting.csv";
    downloadLink.click();
    URL.revokeObjectURL(fileUrl);
    setDownloadOpen(false);
  }

  return (
    <div className="accounting-board">
      <header className="dashboard-intro">
        <div>
          <h2>
            {t("navAccounting")}
            <CheckMark />
          </h2>
          <p>{t("accountingLead")}</p>
        </div>
        <IntroActions />
      </header>

      <section className="accounting-panel" aria-label={t("navAccounting")}>
        <div className="accounting-tabs">
          <span className="accounting-tab selected">
            <TagIcon />
            {t("orders")}
          </span>
        </div>

        <div className="accounting-filters">
          <label className="accounting-store">
            <span>{t("storeFilter")}</span>
            <select
              value={selectedStoreId}
              aria-label={t("storeFilter")}
              onChange={(changeEvent) => setSelectedStoreId(changeEvent.target.value)}
            >
              <option value="all">{t("all")}</option>
              {stores.map((store) => (
                <option key={store.id} value={store.id}>
                  {store.name}
                </option>
              ))}
            </select>
          </label>

          <div className="accounting-range" ref={rangeRef}>
            <button
              type="button"
              className="accounting-range-button"
              aria-label={t("dateRange")}
              aria-expanded={rangeOpen}
              onClick={() => setRangeOpen((currentlyOpen) => !currentlyOpen)}
            >
              {rangeLabel}
            </button>
            {rangeOpen ? (
              <div className="accounting-range-menu">
                <label>
                  {t("dateRangeStart")}
                  <input
                    type="date"
                    value={startDate}
                    onChange={(changeEvent) => setStartDate(changeEvent.target.value)}
                  />
                </label>
                <label>
                  {t("dateRangeEnd")}
                  <input
                    type="date"
                    value={endDate}
                    onChange={(changeEvent) => setEndDate(changeEvent.target.value)}
                  />
                </label>
              </div>
            ) : null}
          </div>

          <div className="accounting-download" ref={downloadRef}>
            <button
              type="button"
              className="accounting-download-button"
              aria-expanded={downloadOpen}
              aria-controls={downloadMenuId}
              onClick={() => setDownloadOpen((currentlyOpen) => !currentlyOpen)}
            >
              {t("download")}
              <ChevronIcon />
            </button>
            {downloadOpen ? (
              <div className="accounting-download-menu" id={downloadMenuId} role="menu">
                <button type="button" role="menuitem" onClick={downloadLedger}>
                  {t("downloadCsv")}
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div className="accounting-cards">
          <article>
            <p>{t("totalSales")}</p>
            <strong>{formatAccountingMoney(accountingBook.sales)}</strong>
          </article>
          <article>
            <p>{t("totalDiscounts")}</p>
            <strong>{formatAccountingMoney(accountingBook.discounts)}</strong>
          </article>
          <article>
            <p>{t("accountingOrders")}</p>
            <strong>{accountingBook.orderCount}</strong>
          </article>
          <article>
            <p>{t("totalTax")}</p>
            <strong>{formatAccountingMoney(accountingBook.tax)}</strong>
          </article>
          <article>
            <p>{t("totalTip")}</p>
            <strong>{formatAccountingMoney(accountingBook.tip)}</strong>
          </article>
        </div>

        <div className="accounting-table-wrap">
          <table className="accounting-table">
            <thead>
              <tr>
                <th>{t("invoiceId")}</th>
                <th>{t("paymentMethod")}</th>
                <th>{t("accountingStatus")}</th>
                <th>{t("accountingSubtotal")}</th>
                <th>{t("accountingDiscounts")}</th>
                <th>{t("accountingTax")}</th>
                <th>{t("accountingTip")}</th>
                <th>{t("columnTotal")}</th>
                <th>{t("orderDate")}</th>
              </tr>
            </thead>
            <tbody>
              {ledgerOrders.map((foodOrder) => {
                const finance = readInvoiceFinance(foodOrder);
                return (
                  <tr key={foodOrder.id}>
                    <td>{foodOrder.invoiceId}</td>
                    <td>{t(foodOrder.paymentMethod === "card" ? "card" : "cash")}</td>
                    <td className={foodOrder.paidStatus === "paid" ? "paid" : "unpaid"}>
                      {t(foodOrder.paidStatus === "paid" ? "paid" : "unpaid")}
                    </td>
                    <td>{formatAccountingMoney(finance.subtotal)}</td>
                    <td>{formatAccountingMoney(finance.discountAmount)}</td>
                    <td>{formatAccountingMoney(finance.taxAmount)}</td>
                    <td>{formatAccountingMoney(finance.tipAmount)}</td>
                    <td>{formatAccountingMoney(finance.totalAmount)}</td>
                    <td>{formatDisplayDate(foodOrder.orderedOn)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {ledgerOrders.length === 0 ? (
            <div className="accounting-empty">
              <ClocheIcon />
              <p>{t("noRecords")}</p>
            </div>
          ) : null}
        </div>
      </section>

      <div className="feedback-dock">
        {feedbackOpen ? (
          <aside className="feedback-panel" aria-label={t("feedback")}>
            <h2>{t("feedback")}</h2>
            {(lodgeService?.feedbackNotes.length ?? 0) === 0 ? (
              <p>{t("noFeedback")}</p>
            ) : (
              <ul>
                {lodgeService?.feedbackNotes.map((guestFeedback) => (
                  <li key={guestFeedback.id}>
                    <strong>{guestFeedback.guestName || t("guestFeedback")}</strong>
                    <span>
                      {"★".repeat(guestFeedback.rating)}
                      {"☆".repeat(Math.max(0, 5 - guestFeedback.rating))}
                    </span>
                    <p>{guestFeedback.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        ) : null}
        <button type="button" className="feedback-tab" onClick={() => setFeedbackOpen((currentlyOpen) => !currentlyOpen)}>
          <FlagIcon />
          <span>{t("feedback")}</span>
        </button>
      </div>
      <NeedHelpButton />
    </div>
  );
}

/** Helper. Writes a local date as YYYY-MM-DD, the same order the invoices already use. */
function formatDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Helper. Shows a stored date as MM/DD/YYYY, the shape on the accounting range. */
function formatDisplayDate(dateKey: string): string {
  const [year, month, day] = dateKey.split("-");
  if (!year || !month || !day) {
    return dateKey;
  }
  return `${month}/${day}/${year}`;
}

/** Query helper. Keeps an open invoice when its date sits inside the chosen range, inclusive. */
function orderFallsInRange(foodOrder: FoodOrder, startDate: string, endDate: string): boolean {
  if (!startDate || !endDate) {
    return false;
  }
  const rangeStart = startDate <= endDate ? startDate : endDate;
  const rangeEnd = startDate <= endDate ? endDate : startDate;
  return foodOrder.orderedOn >= rangeStart && foodOrder.orderedOn <= rangeEnd;
}

/** Helper. Shows a zero as ZAR 0, and any other amount with cents. */
function formatAccountingMoney(amount: number): string {
  if (amount === 0) {
    return "ZAR 0";
  }
  return `ZAR ${amount.toFixed(2)}`;
}

/** Helper. Wraps a spreadsheet cell when it contains a comma or quote. */
function csvCell(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

/** Presentational helper. Teal check beside the Accounting title. */
function CheckMark() {
  return (
    <svg className="info-mark" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="8" fill="#14b8a6" />
      <path fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M4.4 8.2 6.7 10.4 11.6 5.6" />
    </svg>
  );
}

/** Presentational helper. The tag on the Orders tab. */
function TagIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M3.5 12.2 12.2 3.5H20v7.8l-8.7 8.7zm11.2-4.4a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z" />
    </svg>
  );
}

/** Presentational helper. The arrow on Download. */
function ChevronIcon() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true">
      <path fill="currentColor" d="M2.2 4.2 6 8l3.8-3.8 1.1 1.1L6 10.2 1.1 5.3z" />
    </svg>
  );
}

/** Presentational helper. Flag mark on the Feedback tab. */
function FlagIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M6 3h2v18H6zm2 1h10l-2 4 2 4H8z" />
    </svg>
  );
}

/** Presentational helper. The serving-cloche mark when the date range has no invoices. */
function ClocheIcon() {
  return (
    <svg className="cloche-icon" viewBox="0 0 80 68" aria-hidden="true">
      <path fill="currentColor" d="M16 18.5 18.2 24.2 23.9 26.4 18.2 28.6 16 34.3 13.8 28.6 8.1 26.4 13.8 24.2Z" />
      <path fill="currentColor" d="M28 8.5 29.4 12.2 33.1 13.6 29.4 15 28 18.7 26.6 15 22.9 13.6 26.6 12.2Z" />
      <circle cx="8" cy="32" r="1.8" fill="currentColor" />
      <path fill="currentColor" d="M26 52c.6-13.5 10-23 22-23s21.4 9.5 22 23H26Z" />
      <circle cx="48" cy="26.2" r="2.8" fill="currentColor" />
      <rect x="46.4" y="27.6" width="3.2" height="4.2" rx="1.2" fill="currentColor" />
      <ellipse cx="48" cy="54.5" rx="26" ry="5.2" fill="currentColor" />
    </svg>
  );
}
