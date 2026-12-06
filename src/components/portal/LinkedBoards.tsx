"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useLodgeService } from "@/components/floor/useLodgeService";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { MessageKey } from "@/lib/i18n/englishMessages";
import { readLodgeSession } from "@/lib/lodgeSession";
import {
  formatOrderTotal,
  ordersForPeriod,
  renameLodge,
  summarizeOrders,
  tableAuditPath,
  type TableStatus,
} from "@/lib/lodgeService";
import { formatMenuPrice, type MenuItem } from "@/lib/menuCatalog";
import { useMenuCatalog } from "@/components/menus/useMenuCatalog";

const statusLabelKeys: Record<TableStatus, MessageKey> = {
  available: "tableAvailable",
  occupied: "tableOccupied",
  reserved: "tableReserved",
};

/**
 * Client screen in src/components/portal.
 * Stores lists the lodge and every table from the same floor as Table Management.
 */
export function StoresBoard() {
  const { t } = useLanguage();
  const { lodgeService } = useLodgeService();
  const tables = lodgeService?.tables ?? [];

  return (
    <section className="connected-board">
      <header className="dashboard-intro">
        <div>
          <h2>{lodgeService?.lodgeName || t("navStores")}</h2>
          <p>{t("connectedFromOrders")}</p>
        </div>
        <Link className="table-secondary" href="/portal/tables">
          {t("navTables")}
        </Link>
      </header>
      <ul className="connected-list">
        {tables.map((diningTable) => (
          <li key={diningTable.id}>
            <span>
              <strong>{diningTable.name}</strong>
              {" · "}
              {diningTable.seats} {t("seats")}
              {" · "}
              {t(statusLabelKeys[diningTable.status])}
            </span>
            <Link href={tableAuditPath(diningTable.id)}>{t("tableHistory")}</Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Client screen in src/components/portal.
 * Reports repeats the invoice totals from Food orders, then lists each open invoice.
 */
export function ReportsBoard() {
  const { t } = useLanguage();
  const { lodgeService } = useLodgeService();
  const openOrders = lodgeService ? ordersForPeriod(lodgeService.orders, "all", new Date()) : [];
  const orderSummary = summarizeOrders(openOrders);

  return (
    <section className="connected-board">
      <header className="dashboard-intro">
        <div>
          <h2>{t("navReports")}</h2>
          <p>{t("connectedFromOrders")}</p>
        </div>
        <Link className="table-secondary" href="/portal/orders">
          {t("navOrders")}
        </Link>
      </header>
      <div className="connected-stats">
        <p className="connected-stat">
          <span>{t("totalOrders")}</span>
          <strong>{orderSummary.orderCount}</strong>
        </p>
        <p className="connected-stat">
          <span>{t("revenue")}</span>
          <strong>{formatOrderTotal(orderSummary.revenue)}</strong>
        </p>
        <p className="connected-stat">
          <span>{t("customers")}</span>
          <strong>{orderSummary.customerCount}</strong>
        </p>
        <p className="connected-stat">
          <span>{t("feedback")}</span>
          <strong>{lodgeService?.feedbackNotes.length ?? 0}</strong>
        </p>
      </div>
      <ul className="connected-list">
        {(lodgeService?.feedbackNotes ?? []).map((guestFeedback) => (
          <li key={guestFeedback.id}>
            <span>
              <strong>{guestFeedback.guestName || t("guestFeedback")}</strong>
              {" · "}
              {guestFeedback.message}
            </span>
            <span>
              {"★".repeat(guestFeedback.rating)}
              {guestFeedback.tableName ? ` · ${guestFeedback.tableName}` : ""}
            </span>
          </li>
        ))}
      </ul>
      <ul className="connected-list">
        {openOrders.map((foodOrder) => (
          <li key={foodOrder.id}>
            <Link href={`/portal/orders?invoice=${encodeURIComponent(foodOrder.invoiceId)}`}>{foodOrder.invoiceId}</Link>
            <span>
              {foodOrder.deliveryLabel ||
                t(
                  foodOrder.deliveryKind === "table"
                    ? "tableService"
                    : foodOrder.deliveryKind === "delivery"
                      ? "delivery"
                      : "pickup",
                )}
              {" · "}
              {formatOrderTotal(foodOrder.totalAmount)}
              {" · "}
              {t(foodOrder.paidStatus === "paid" ? "paid" : "unpaid")}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

type VisibleDish = {
  id: string;
  menuName: string;
  categoryName: string;
  item: MenuItem;
};

/**
 * Client screen in src/components/portal.
 * Marketing shows the visible dishes from Menus, so a menu edit shows up here.
 */
export function MarketingBoard() {
  const { t } = useLanguage();
  const menuCatalog = useMenuCatalog();
  const visibleDishes: VisibleDish[] = (menuCatalog?.menus ?? []).flatMap((lodgeMenu) =>
    lodgeMenu.categories.flatMap((category) =>
      category.items
        .filter((menuItem) => menuItem.visible && category.visible)
        .map((menuItem) => ({
          id: menuItem.id,
          menuName: lodgeMenu.name,
          categoryName: category.name,
          item: menuItem,
        })),
    ),
  );

  return (
    <section className="connected-board">
      <header className="dashboard-intro">
        <div>
          <h2>{t("navMarketing")}</h2>
          <p>{t("visibleDishes")}</p>
        </div>
        <Link className="table-secondary" href="/portal/menus">
          {t("navMenus")}
        </Link>
      </header>
      {visibleDishes.length === 0 ? (
        <p>{t("noRecords")}</p>
      ) : (
        <ul className="connected-list">
          {visibleDishes.map((visibleDish) => (
            <li key={visibleDish.id}>
              <span className="connected-dish">
                {visibleDish.item.photoDataUrl ? (
                  <img className="item-thumb" src={visibleDish.item.photoDataUrl} alt="" />
                ) : null}
                <strong>{visibleDish.item.name}</strong>
                {" · "}
                {visibleDish.categoryName}
                {visibleDish.item.description ? ` · ${visibleDish.item.description}` : ""}
              </span>
              <span>
                {visibleDish.item.prices.map((price) => formatMenuPrice(price.amount)).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Client screen in src/components/portal.
 * Integrations splits the same invoices into cash and card.
 */
export function IntegrationsBoard() {
  const { t } = useLanguage();
  const { lodgeService } = useLodgeService();
  const orderSummary = summarizeOrders(lodgeService ? ordersForPeriod(lodgeService.orders, "all", new Date()) : []);

  return (
    <section className="connected-board">
      <header className="dashboard-intro">
        <div>
          <h2>{t("navIntegrations")}</h2>
          <p>{t("connectedFromOrders")}</p>
        </div>
        <Link className="table-secondary" href="/portal/orders">
          {t("navOrders")}
        </Link>
      </header>
      <div className="connected-stats">
        <p className="connected-stat">
          <span>{t("cashOnInvoices")}</span>
          <strong>
            {orderSummary.cashCount} · {formatOrderTotal(orderSummary.cashTotal)}
          </strong>
        </p>
        <p className="connected-stat">
          <span>{t("cardOnInvoices")}</span>
          <strong>
            {orderSummary.cardCount} · {formatOrderTotal(orderSummary.cardTotal)}
          </strong>
        </p>
      </div>
    </section>
  );
}

/**
 * Client screen in src/components/portal.
 * Settings renames the lodge. Stores and the dashboard read that name.
 */
export function SettingsBoard() {
  const { t } = useLanguage();
  const { lodgeService, saveLodgeService } = useLodgeService();
  const [lodgeName, setLodgeName] = useState("");
  const [emailAddress, setEmailAddress] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const session = readLodgeSession();
    setEmailAddress(session?.emailAddress ?? "");
  }, []);

  useEffect(() => {
    if (lodgeService) {
      setLodgeName(lodgeService.lodgeName);
    }
  }, [lodgeService]);

  /** Event handler. Saves the lodge name onto the shared record. */
  function handleSaveName(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    if (!lodgeService) {
      return;
    }
    if (!lodgeName.trim()) {
      setFormError(t("enterLodgeName"));
      return;
    }
    setFormError("");
    saveLodgeService(renameLodge(lodgeService, lodgeName));
  }

  return (
    <section className="connected-board">
      <header className="dashboard-intro">
        <div>
          <h2>{t("navSettings")}</h2>
          <p>{emailAddress}</p>
        </div>
      </header>
      <form className="connected-form table-add" onSubmit={handleSaveName}>
        <label>
          {t("lodgeNameLabel")}
          <input value={lodgeName} onChange={(changeEvent) => setLodgeName(changeEvent.target.value)} />
        </label>
        <button type="submit" className="table-primary">
          {t("saveLodgeName")}
        </button>
        {formError ? <p className="table-form-error">{formError}</p> : null}
      </form>
    </section>
  );
}
