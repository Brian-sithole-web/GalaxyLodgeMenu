"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { NeedHelpButton } from "@/components/auth/NeedHelpButton";
import { IntroActions } from "@/components/portal/IntroActions";
import { useLodgeService } from "@/components/floor/useLodgeService";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { MessageKey } from "@/lib/i18n/englishMessages";
import {
  belongsToSelectedStore,
  deleteFoodOrder,
  formatOrderTotal,
  listLodgeStores,
  moveFoodOrderToTable,
  patchFoodOrder,
  restoreFoodOrder,
  type DeliveryKind,
  type DiningKind,
  type FoodOrder,
  type LodgeStore,
  type OrderProgress,
  type PaidStatus,
  type PaymentMethod,
} from "@/lib/lodgeService";
import { orderMailMessageKey, requestOrderUpdateMail, type OrderMailNotice } from "@/lib/requestOrderUpdateMail";

type OrderListTab = "open" | "deleted";

type OrderFilters = {
  invoiceQuery: string;
  storeName: string;
  paymentMethod: "all" | PaymentMethod;
  deliveryKind: "all" | DeliveryKind;
  diningKind: "all" | DiningKind;
};

type FilterChoice<Value extends string> = {
  value: Value;
  labelKey: MessageKey;
  labelText?: string;
};

const emptyFilters: OrderFilters = {
  invoiceQuery: "",
  storeName: "all",
  paymentMethod: "all",
  deliveryKind: "all",
  diningKind: "all",
};

const pageSizeChoices = [10, 25, 50];

/** Helper. A short tone so the kitchen hears a new invoice without watching the list. */
function playKitchenChime() {
  try {
    const audioContext = new AudioContext();
    const tone = audioContext.createOscillator();
    const volume = audioContext.createGain();
    tone.frequency.value = 880;
    volume.gain.value = 0.05;
    tone.connect(volume);
    volume.connect(audioContext.destination);
    tone.start();
    tone.stop(audioContext.currentTime + 0.18);
    window.setTimeout(() => void audioContext.close(), 400);
  } catch {
    // A browser can block sound until the kitchen has clicked the page.
  }
}

const paidStatusKeys: Record<PaidStatus, MessageKey> = {
  paid: "paid",
  unpaid: "unpaid",
};

const orderProgressKeys: Record<OrderProgress, MessageKey> = {
  completed: "completed",
  preparing: "preparing",
  received: "received",
};

const paymentMethodKeys: Record<PaymentMethod, MessageKey> = {
  cash: "cash",
  card: "card",
};

/**
 * Client screen in src/components/orders.
 * The food-order monitor: the welcome strip, the open and deleted lists,
 * and the filters that narrow that list. Invoices come from the shared floor
 * record, so a table seated on Table Management shows up here.
 */
export function FoodOrdersBoard() {
  const { t } = useLanguage();
  const { lodgeService, saveLodgeService } = useLodgeService();
  const seenOrderIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!lodgeService) {
      return;
    }
    const openOrderIds = new Set(lodgeService.orders.filter((foodOrder) => !foodOrder.deleted).map((foodOrder) => foodOrder.id));
    if (seenOrderIds.current) {
      openOrderIds.forEach((orderId) => {
        if (!seenOrderIds.current?.has(orderId)) {
          playKitchenChime();
        }
      });
    }
    seenOrderIds.current = openOrderIds;
  }, [lodgeService]);
  const foodOrders = lodgeService?.orders ?? [];
  const [activeTab, setActiveTab] = useState<OrderListTab>("open");
  const [orderMailNotice, setOrderMailNotice] = useState<OrderMailNotice | "">("");
  const [orderMailAddress, setOrderMailAddress] = useState("");
  const [draftFilters, setDraftFilters] = useState<OrderFilters>(emptyFilters);
  const [appliedFilters, setAppliedFilters] = useState<OrderFilters>(emptyFilters);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [pageIndex, setPageIndex] = useState(0);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [copiedInvoiceId, setCopiedInvoiceId] = useState("");
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [invoiceQueryApplied, setInvoiceQueryApplied] = useState(false);

  useEffect(() => {
    if (!lodgeService || invoiceQueryApplied) {
      return;
    }

    setInvoiceQueryApplied(true);
    const invoiceQuery = new URLSearchParams(window.location.search).get("invoice") ?? "";
    if (!invoiceQuery) {
      return;
    }

    setDraftFilters((currentFilters) => ({ ...currentFilters, invoiceQuery }));
    setAppliedFilters((currentFilters) => ({ ...currentFilters, invoiceQuery }));
    setPageIndex(0);
  }, [lodgeService, invoiceQueryApplied]);

  useEffect(() => {
    if (!openMenuId) {
      return;
    }

    /** Event handler. Closes the open filter or status menu when the pointer lands outside it. */
    function handlePointerDown(pointerEvent: PointerEvent) {
      const target = pointerEvent.target;
      if (!(target instanceof Element)) {
        setOpenMenuId(null);
        return;
      }
      if (!target.closest(`[data-menu-root="${openMenuId}"]`)) {
        setOpenMenuId(null);
      }
    }

    /** Event handler. Closes the open menu on Escape. */
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape") {
        setOpenMenuId(null);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenuId]);

  const stores = lodgeService ? listLodgeStores(lodgeService) : [];
  const showingDeleted = activeTab === "deleted";
  const matchingOrders = foodOrders.filter((foodOrder) => {
    if (foodOrder.deleted !== showingDeleted) {
      return false;
    }
    return orderMatchesFilters(foodOrder, appliedFilters, stores);
  });
  const pageCount = Math.max(1, Math.ceil(matchingOrders.length / rowsPerPage));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const pageOrders = matchingOrders.slice(
    safePageIndex * rowsPerPage,
    safePageIndex * rowsPerPage + rowsPerPage,
  );
  const detailOrder = foodOrders.find((foodOrder) => foodOrder.id === detailOrderId) ?? null;
  const freeTables = (lodgeService?.tables ?? []).filter(
    (diningTable) => !diningTable.orderId && diningTable.status !== "occupied" && diningTable.id !== detailOrder?.tableId,
  );

  /** Command. Keeps the next page of the current list inside the available pages. */
  function showPage(nextPageIndex: number) {
    setPageIndex(Math.min(Math.max(nextPageIndex, 0), pageCount - 1));
  }

  /** Command. Applies the draft filters and returns to the first page. */
  function applyFilters() {
    setAppliedFilters(draftFilters);
    setPageIndex(0);
    setOpenMenuId(null);
  }

  /** Command. Clears both the draft and the applied filters. */
  function resetFilters() {
    setDraftFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
    setPageIndex(0);
    setOpenMenuId(null);
  }

  /**
   * Command. Writes a status change onto the shared record.
   * Delete frees the table. Restore seats the party again when that table is free.
   */
  function updateOrder(orderId: string, patch: Partial<FoodOrder>) {
    if (!lodgeService) {
      return;
    }
    if (patch.deleted === true) {
      saveLodgeService(deleteFoodOrder(lodgeService, orderId));
      return;
    }
    if (patch.deleted === false) {
      saveLodgeService(restoreFoodOrder(lodgeService, orderId));
      return;
    }
    const currentOrder = lodgeService.orders.find((foodOrder) => foodOrder.id === orderId);
    const progressChanged = Boolean(
      currentOrder &&
        !currentOrder.deleted &&
        patch.orderProgress &&
        patch.orderProgress !== currentOrder.orderProgress,
    );
    const paidNow = Boolean(
      currentOrder &&
        !currentOrder.deleted &&
        patch.paidStatus === "paid" &&
        currentOrder.paidStatus !== "paid",
    );
    const nextService = patchFoodOrder(lodgeService, orderId, {
      ...(patch.paymentMethod ? { paymentMethod: patch.paymentMethod } : {}),
      ...(patch.paidStatus ? { paidStatus: patch.paidStatus } : {}),
      ...(patch.orderProgress ? { orderProgress: patch.orderProgress } : {}),
      ...(patch.guestEmail !== undefined ? { guestEmail: patch.guestEmail } : {}),
      ...(patch.totalAmount !== undefined ? { totalAmount: patch.totalAmount } : {}),
    });
    saveLodgeService(nextService);
    if (!progressChanged && !paidNow) {
      return;
    }
    const updatedOrder = nextService.orders.find((foodOrder) => foodOrder.id === orderId);
    if (!updatedOrder) {
      return;
    }
    setOrderMailAddress(updatedOrder.guestEmail.trim());
    setOrderMailNotice("");
    void sendOrderLetters(updatedOrder, nextService.lodgeName, paidNow, progressChanged).then((notice) => {
      if (notice !== "skipped") {
        setOrderMailNotice(notice);
      }
    });
  }

  /** Command. Moves this invoice onto a free table and frees the one it left. */
  function moveOrder(orderId: string, tableId: string) {
    if (!lodgeService) {
      return;
    }
    saveLodgeService(moveFoodOrderToTable(lodgeService, orderId, tableId));
  }

  /** Command. Copies the invoice id and shows a short confirmation. */
  async function copyInvoice(invoiceId: string) {
    try {
      await navigator.clipboard.writeText(invoiceId);
    } catch {
      return;
    }
    setCopiedInvoiceId(invoiceId);
  }

  return (
    <div className="food-orders">
      <header className="dashboard-intro">
        <div>
          <h2>
            {t("foodOrders")}
            <CheckMark />
          </h2>
          <p>{t("orderMonitoring")}</p>
          {orderMailNotice && orderMailNotice !== "skipped" ? (
            <p className="order-mail-notice">{t(orderMailMessageKey(orderMailNotice), { email: orderMailAddress })}</p>
          ) : null}
        </div>
        <IntroActions />
      </header>

      <section className="food-orders-panel" aria-label={t("foodOrders")}>
        <div className="food-orders-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "open"}
            className={activeTab === "open" ? "food-orders-tab selected" : "food-orders-tab"}
            onClick={() => {
              setActiveTab("open");
              setPageIndex(0);
            }}
          >
            <ListIcon />
            {t("orders")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "deleted"}
            className={activeTab === "deleted" ? "food-orders-tab selected" : "food-orders-tab"}
            onClick={() => {
              setActiveTab("deleted");
              setPageIndex(0);
            }}
          >
            <TrashIcon />
            {t("deletedOrders")}
          </button>
        </div>

        <div className="food-orders-filters">
          <label className="invoice-search">
            <BarcodeIcon />
            <input
              value={draftFilters.invoiceQuery}
              placeholder={t("invoiceId")}
              aria-label={t("invoiceId")}
              onChange={(changeEvent) =>
                setDraftFilters((currentFilters) => ({
                  ...currentFilters,
                  invoiceQuery: changeEvent.target.value,
                }))
              }
              onKeyDown={(keyEvent) => {
                if (keyEvent.key === "Enter") {
                  applyFilters();
                }
              }}
            />
          </label>

          <FilterMenu
            menuId="store-filter"
            label={t("storeFilter")}
            icon={<StoreIcon />}
            value={draftFilters.storeName}
            options={[
              { value: "all", labelKey: "all" },
              ...stores.map((store) => ({
                value: store.id,
                labelKey: "galaxyLodge" as const,
                labelText: store.name,
              })),
            ]}
            openMenuId={openMenuId}
            onOpen={setOpenMenuId}
            onChange={(storeName) =>
              setDraftFilters((currentFilters) => ({ ...currentFilters, storeName }))
            }
            translate={t}
          />
          <FilterMenu
            menuId="payment-filter"
            label={t("paymentFilter")}
            icon={<CoinIcon />}
            value={draftFilters.paymentMethod}
            options={[
              { value: "all", labelKey: "all" },
              { value: "cash", labelKey: "cash" },
              { value: "card", labelKey: "card" },
            ]}
            openMenuId={openMenuId}
            onOpen={setOpenMenuId}
            onChange={(paymentMethod) =>
              setDraftFilters((currentFilters) => ({ ...currentFilters, paymentMethod }))
            }
            translate={t}
          />
          <FilterMenu
            menuId="delivery-filter"
            label={t("deliveryFilter")}
            icon={<TruckIcon />}
            value={draftFilters.deliveryKind}
            options={[
              { value: "all", labelKey: "all" },
              { value: "table", labelKey: "tableService" },
              { value: "pickup", labelKey: "pickup" },
              { value: "delivery", labelKey: "delivery" },
            ]}
            openMenuId={openMenuId}
            onOpen={setOpenMenuId}
            onChange={(deliveryKind) =>
              setDraftFilters((currentFilters) => ({ ...currentFilters, deliveryKind }))
            }
            translate={t}
          />
          <FilterMenu
            menuId="dining-filter"
            label={t("diningFilter")}
            icon={<ForkIcon />}
            value={draftFilters.diningKind}
            options={[
              { value: "all", labelKey: "all" },
              { value: "dineIn", labelKey: "dineIn" },
              { value: "takeaway", labelKey: "takeaway" },
            ]}
            openMenuId={openMenuId}
            onOpen={setOpenMenuId}
            onChange={(diningKind) =>
              setDraftFilters((currentFilters) => ({ ...currentFilters, diningKind }))
            }
            translate={t}
          />

          <button type="button" className="apply-filter-button" onClick={applyFilters}>
            {t("applyFilter")}
          </button>
          <button type="button" className="reset-filter-button" onClick={resetFilters}>
            {t("resetFilter")}
          </button>
        </div>

        <div className="food-orders-table-card">
          <table className="food-orders-table">
            <thead>
              <tr>
                <th scope="col">{t("invoiceId")}</th>
                <th scope="col">{t("paymentMethod")}</th>
                <th scope="col">{t("columnTotal")}</th>
                <th scope="col">{t("orderDate")}</th>
                <th scope="col">{t("orderTime")}</th>
                <th scope="col">{t("deliveryMethod")}</th>
                <th scope="col">{t("paidStatus")}</th>
                <th scope="col">{t("orderStatus")}</th>
                <th scope="col">
                  <span className="column-overflow" aria-label={t("orderActions")}>
                    ...
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {pageOrders.length === 0 ? (
                <tr>
                  <td className="food-orders-empty" colSpan={9}>
                    {t("noMatchingOrders")}
                  </td>
                </tr>
              ) : (
                pageOrders.map((foodOrder) => (
                  <tr key={foodOrder.id}>
                    <td>
                      <span className="invoice-id">{foodOrder.invoiceId}</span>
                      <span className="invoice-email">{foodOrder.guestEmail}</span>
                    </td>
                    <td>
                      <span className="payment-pill">{t(paymentMethodKeys[foodOrder.paymentMethod])}</span>
                    </td>
                    <td>{formatOrderTotal(foodOrder.totalAmount)}</td>
                    <td>{foodOrder.orderedOn}</td>
                    <td>{foodOrder.orderedAt}</td>
                    <td>
                      {foodOrder.deliveryLabel ? (
                        <span className="delivery-pill">{foodOrder.deliveryLabel}</span>
                      ) : null}
                    </td>
                    <td>
                      <StatusMenu
                        menuId={`paid-${foodOrder.id}`}
                        label={t("paidStatus")}
                        valueLabel={t(paidStatusKeys[foodOrder.paidStatus])}
                        options={(["paid", "unpaid"] as const).map((paidStatus) => ({
                          value: paidStatus,
                          label: t(paidStatusKeys[paidStatus]),
                        }))}
                        openMenuId={openMenuId}
                        onOpen={setOpenMenuId}
                        onChange={(paidStatus) => updateOrder(foodOrder.id, { paidStatus })}
                      />
                    </td>
                    <td>
                      <StatusMenu
                        menuId={`progress-${foodOrder.id}`}
                        label={t("orderStatus")}
                        valueLabel={t(orderProgressKeys[foodOrder.orderProgress])}
                        options={(["received", "preparing", "completed"] as const).map((orderProgress) => ({
                          value: orderProgress,
                          label: t(orderProgressKeys[orderProgress]),
                        }))}
                        openMenuId={openMenuId}
                        onOpen={setOpenMenuId}
                        onChange={(orderProgress) => updateOrder(foodOrder.id, { orderProgress })}
                      />
                    </td>
                    <td>
                      <div className="order-actions">
                        <button
                          type="button"
                          className="order-action info"
                          aria-label={t("orderDetails")}
                          onClick={() => setDetailOrderId(foodOrder.id)}
                        >
                          <InfoIcon />
                        </button>
                        <button
                          type="button"
                          className="order-action copy"
                          aria-label={
                            copiedInvoiceId === foodOrder.invoiceId ? t("copiedInvoice") : t("copyInvoice")
                          }
                          onClick={() => void copyInvoice(foodOrder.invoiceId)}
                        >
                          <CopyIcon />
                        </button>
                        {foodOrder.deleted ? (
                          <button
                            type="button"
                            className="order-action restore"
                            aria-label={t("restoreOrder")}
                            onClick={() => updateOrder(foodOrder.id, { deleted: false })}
                          >
                            <RestoreIcon />
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="order-action delete"
                            aria-label={t("delete")}
                            onClick={() => updateOrder(foodOrder.id, { deleted: true })}
                          >
                            <TrashIcon />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <footer className="food-orders-pager">
          <label className="rows-per-page">
            {t("rowsPerPage")}
            <select
              value={rowsPerPage}
              aria-label={t("rowsPerPage")}
              onChange={(changeEvent) => {
                setRowsPerPage(Number(changeEvent.target.value));
                setPageIndex(0);
              }}
            >
              {pageSizeChoices.map((pageSize) => (
                <option key={pageSize} value={pageSize}>
                  {pageSize}
                </option>
              ))}
            </select>
          </label>
          <div className="page-switch">
            <button
              type="button"
              aria-label={t("previousPage")}
              disabled={safePageIndex === 0}
              onClick={() => showPage(safePageIndex - 1)}
            >
              ‹
            </button>
            <span aria-label={t("pageNumber", { page: safePageIndex + 1 })}>{safePageIndex + 1}</span>
            <button
              type="button"
              aria-label={t("nextPage")}
              disabled={safePageIndex >= pageCount - 1}
              onClick={() => showPage(safePageIndex + 1)}
            >
              ›
            </button>
          </div>
        </footer>
      </section>

      {detailOrder ? (
        <div className="dialog-backdrop" role="presentation" onClick={() => setDetailOrderId(null)}>
          <div
            className="dialog-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-detail-title"
            onClick={(clickEvent) => clickEvent.stopPropagation()}
          >
            <div className="dialog-header">
              <h2 id="order-detail-title">{t("orderDetails")}</h2>
              <button type="button" className="toolbar-icon-button" aria-label={t("close")} onClick={() => setDetailOrderId(null)}>
                ×
              </button>
            </div>
            <div className="dialog-body order-detail-body">
              <p>
                <strong>{detailOrder.invoiceId}</strong>
              </p>
              {detailOrder.guestEmail ? <p>{detailOrder.guestEmail}</p> : null}
              <p>
                {t(paymentMethodKeys[detailOrder.paymentMethod])} · {formatOrderTotal(detailOrder.totalAmount)}
              </p>
              <p>
                {detailOrder.orderedOn} · {detailOrder.orderedAt}
              </p>
              {detailOrder.deliveryLabel ? <p>{detailOrder.deliveryLabel}</p> : null}
              {detailOrder.lines.length > 0 ? (
                <ul className="order-lines">
                  {detailOrder.lines.map((orderLine) => (
                    <li key={`${orderLine.itemId}-${orderLine.itemName}`}>
                      {orderLine.quantity} × {orderLine.itemName}
                    </li>
                  ))}
                </ul>
              ) : null}
              <p>
                {t(paidStatusKeys[detailOrder.paidStatus])} · {t(orderProgressKeys[detailOrder.orderProgress])}
              </p>
              {detailOrder.deleted ? null : (
                <div className="order-move">
                  <p>{t("moveToTable")}</p>
                  {freeTables.length === 0 ? (
                    <p>{t("noFreeTable")}</p>
                  ) : (
                    freeTables.map((diningTable) => (
                      <button
                        key={diningTable.id}
                        type="button"
                        className="table-secondary"
                        onClick={() => moveOrder(detailOrder.id, diningTable.id)}
                      >
                        {diningTable.name}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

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
                    <span>
                      {[guestFeedback.tableName, guestFeedback.guestEmail, guestFeedback.sentOn, guestFeedback.sentAt]
                        .filter((part) => part)
                        .join(" · ")}
                    </span>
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

/**
 * Command. Mails the ordering address.
 * A change to Paid sends Order successful, then the received letter.
 * A later stage change sends preparing or completed to that same address.
 */
async function sendOrderLetters(
  foodOrder: FoodOrder,
  lodgeName: string,
  paidNow: boolean,
  progressChanged: boolean,
): Promise<OrderMailNotice> {
  if (paidNow) {
    const successfulNotice = await requestOrderUpdateMail(foodOrder, lodgeName, "successful");
    const receivedNotice = await requestOrderUpdateMail({ ...foodOrder, orderProgress: "received" }, lodgeName, "received");
    if (successfulNotice === "skipped" && receivedNotice === "skipped") {
      return "skipped";
    }
    if (successfulNotice === "not_connected" || receivedNotice === "not_connected") {
      return "not_connected";
    }
    if (successfulNotice === "failed" || receivedNotice === "failed") {
      return "failed";
    }
    return "sent";
  }
  if (!progressChanged) {
    return "skipped";
  }
  return requestOrderUpdateMail(foodOrder, lodgeName, foodOrder.orderProgress);
}

/**
 * Helper. True when an order matches the filters that were applied, not the ones still being typed.
 * All keeps every store. A store row keeps invoices that belong to that store.
 */
function orderMatchesFilters(foodOrder: FoodOrder, filters: OrderFilters, stores: LodgeStore[]): boolean {
  const invoiceQuery = filters.invoiceQuery.trim().toLowerCase();
  if (invoiceQuery) {
    const invoiceText = `${foodOrder.invoiceId} ${foodOrder.guestEmail} ${foodOrder.deliveryLabel}`.toLowerCase();
    if (!invoiceText.includes(invoiceQuery)) {
      return false;
    }
  }
  if (!belongsToSelectedStore(foodOrder.storeId, filters.storeName, stores)) {
    return false;
  }
  if (filters.paymentMethod !== "all" && foodOrder.paymentMethod !== filters.paymentMethod) {
    return false;
  }
  if (filters.deliveryKind !== "all" && foodOrder.deliveryKind !== filters.deliveryKind) {
    return false;
  }
  if (filters.diningKind !== "all" && foodOrder.diningKind !== filters.diningKind) {
    return false;
  }
  return true;
}

type FilterMenuProps<Value extends string> = {
  menuId: string;
  label: string;
  icon: ReactNode;
  value: Value;
  options: FilterChoice<Value>[];
  openMenuId: string | null;
  onOpen: (menuId: string | null) => void;
  onChange: (value: Value) => void;
  translate: (messageKey: MessageKey) => string;
};

/**
 * Control in src/components/orders/FoodOrdersBoard.tsx.
 * One of the white All menus on the filter row. Choosing a value only updates the draft.
 */
function FilterMenu<Value extends string>({
  menuId,
  label,
  icon,
  value,
  options,
  openMenuId,
  onOpen,
  onChange,
  translate,
}: FilterMenuProps<Value>) {
  const menuOpen = openMenuId === menuId;
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  return (
    <div className="order-filter" data-menu-root={menuId}>
      <button
        type="button"
        className="order-filter-button"
        aria-label={label}
        aria-expanded={menuOpen}
        aria-haspopup="listbox"
        onClick={() => onOpen(menuOpen ? null : menuId)}
      >
        {icon}
        <span>{selectedOption.labelText || translate(selectedOption.labelKey)}</span>
        <ChevronIcon />
      </button>
      {menuOpen ? (
        <div className="order-filter-menu" role="listbox" aria-label={label}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              className="order-filter-option"
              onClick={() => {
                onChange(option.value);
                onOpen(null);
              }}
            >
              {option.labelText || translate(option.labelKey)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

type StatusMenuProps<Value extends string> = {
  menuId: string;
  label: string;
  valueLabel: string;
  options: { value: Value; label: string }[];
  openMenuId: string | null;
  onOpen: (menuId: string | null) => void;
  onChange: (value: Value) => void;
};

/**
 * Control in src/components/orders/FoodOrdersBoard.tsx.
 * The teal Paid and Completed menus on a row. The choice is written onto that order immediately.
 */
function StatusMenu<Value extends string>({
  menuId,
  label,
  valueLabel,
  options,
  openMenuId,
  onOpen,
  onChange,
}: StatusMenuProps<Value>) {
  const menuOpen = openMenuId === menuId;

  return (
    <div className="status-menu" data-menu-root={menuId}>
      <button
        type="button"
        className="status-button"
        aria-label={label}
        aria-expanded={menuOpen}
        aria-haspopup="listbox"
        onClick={() => onOpen(menuOpen ? null : menuId)}
      >
        {valueLabel}
        <ChevronIcon />
      </button>
      {menuOpen ? (
        <div className="order-filter-menu status-menu-list" role="listbox" aria-label={label}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              className="order-filter-option"
              onClick={() => {
                onChange(option.value);
                onOpen(null);
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Presentational helper. Teal circle with a check beside the Food orders title. */
function CheckMark() {
  return (
    <svg className="info-mark" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="8" fill="#14b8a6" />
      <path fill="none" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M4.4 8.2 6.7 10.4 11.6 5.6" />
    </svg>
  );
}

/** Presentational helper. Store mark on the first All filter. */
function StoreIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M4 9 5.2 4h13.6L20 9v2a3 3 0 0 1-2 .8 3 3 0 0 1-2-.8 3 3 0 0 1-4 0 3 3 0 0 1-2 .8 3 3 0 0 1-2-.8 3 3 0 0 1-2 .8A3 3 0 0 1 4 11zm2 3.2V20h5v-4h2v4h5v-7.5a5 5 0 0 1-1.6.3 5 5 0 0 1-3.4-1.3 5 5 0 0 1-3.4 1.3 5 5 0 0 1-1.6-.3z" />
    </svg>
  );
}

/** Presentational helper. Coin mark on the payment filter. */
function CoinIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path fill="currentColor" d="M11 7h2.2v1.1c1.3.2 2.2 1 2.2 2.2 0 1.5-1.1 2.2-2.6 2.5l-1.2.2v2.2h3.2v1.6H11v-1.2c-1.5-.2-2.6-1.1-2.6-2.5h1.8c0 .5.4.8 1 .8h.6v-2.1l-1-.2c-1.4-.3-2.3-1.1-2.3-2.4 0-1.2 1-2.1 2.5-2.3V7zm1.2 2.6v1.8h.5c.6 0 1-.3 1-.8s-.4-1-1-1h-.5zm-.2 4.2v2h.8c.7 0 1.1-.3 1.1-.9 0-.5-.4-.8-1-.9l-.9-.2z" />
    </svg>
  );
}

/** Presentational helper. Truck mark on the delivery filter. */
function TruckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M3 6h11v8h1.2l1.6-3H20v5h1v2h-1.1a2.5 2.5 0 0 1-4.8 0H9.9a2.5 2.5 0 0 1-4.8 0H3zm2.5 11.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2zm10 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM16 9v2h2.2l-.8-2z" />
    </svg>
  );
}

/** Presentational helper. Fork mark on the dining filter. */
function ForkIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M8 3v7a2 2 0 0 1-2 2H5v9h2v-7h1a2 2 0 0 1 2-2V3zm6 0c2.2 2.4 3 4.6 3 7.2 0 2.2-1.1 3.6-2.8 4.1V21h-2V3z" />
    </svg>
  );
}

/** Presentational helper. Barcode mark inside the invoice search. */
function BarcodeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M4 5h2v14H4zm3 0h1v14H7zm3 0h2v14h-2zm3 0h1v14h-1zm2 0h3v14h-3zm4 0h1v14h-1z" />
    </svg>
  );
}

/** Presentational helper. List mark on the Orders tab. */
function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M4 6h2v2H4zm4 0h12v2H8zM4 11h2v2H4zm4 0h12v2H8zM4 16h2v2H4zm4 0h12v2H8z" />
    </svg>
  );
}

/** Presentational helper. Trash mark on the Deleted Orders tab and the delete action. */
function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4zm1 6h2v8h-2zm4 0h2v8h-2zM7 9h2v8H7z" />
    </svg>
  );
}

/** Presentational helper. The chevron on filter and status menus. */
function ChevronIcon() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true">
      <path fill="currentColor" d="M2.2 4.2 6 8l3.8-3.8 1.1 1.1L6 10.2 1.1 5.3z" />
    </svg>
  );
}

/** Presentational helper. Information mark on a row. */
function InfoIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path fill="currentColor" d="M11 10h2v7h-2zm0-3h2v2h-2z" />
    </svg>
  );
}

/** Presentational helper. Copy mark on a row. */
function CopyIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M8 7V4h12v12h-3v3H4V7zm2 0h7v7h2V6H10zm-4 2v8h8V9z" />
    </svg>
  );
}

/** Presentational helper. Restore mark on a deleted row. */
function RestoreIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 5V2L7 6l5 4V7a5 5 0 1 1-4.3 2.5L6.2 8A7 7 0 1 0 12 5z" />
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
