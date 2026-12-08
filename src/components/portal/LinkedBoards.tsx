"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useLodgeService } from "@/components/floor/useLodgeService";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { MessageKey } from "@/lib/i18n/englishMessages";
import { readLodgeSession } from "@/lib/lodgeSession";
import {
  formatOrderTotal,
  mostSoldFoods,
  normalizeTaxRate,
  ordersForPeriod,
  renameLodge,
  summarizeOrders,
  tableAuditPath,
  type OpeningDay,
  type TableStatus,
} from "@/lib/lodgeService";
import { createMenuRecordId } from "@/lib/menuCatalog";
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
        {(lodgeService?.openingHours ?? []).map((openingDay) => (
          <li key={openingDay.day}>
            <span>
              <strong>{openingDay.day}</strong>
              {" · "}
              {openingDay.opens} - {openingDay.closes}
            </span>
            <span>{normalizeTaxRate(lodgeService?.taxRatePercent)}% {t("taxRate")}</span>
          </li>
        ))}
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
      <h3>{t("popularDishes")}</h3>
      <ul className="connected-list">
        {mostSoldFoods(openOrders).length === 0 ? <li>{t("noRecords")}</li> : null}
        {mostSoldFoods(openOrders).map((soldDish) => (
          <li key={soldDish.itemName}>
            <strong>{soldDish.itemName}</strong>
            <span>{t("soldCount", { count: soldDish.quantity })}</span>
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
  const { lodgeService, saveLodgeService } = useLodgeService();
  const [promotionTitle, setPromotionTitle] = useState("");
  const [promotionDetails, setPromotionDetails] = useState("");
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
      <form
        className="connected-form table-add"
        onSubmit={(submitEvent) => {
          submitEvent.preventDefault();
          if (!lodgeService || !promotionTitle.trim()) {
            return;
          }
          saveLodgeService({
            ...lodgeService,
            promotions: [
              {
                id: createMenuRecordId(),
                title: promotionTitle.trim(),
                details: promotionDetails.trim(),
                active: true,
              },
              ...lodgeService.promotions,
            ],
          });
          setPromotionTitle("");
          setPromotionDetails("");
        }}
      >
        <label>
          {t("promotionTitle")}
          <input value={promotionTitle} onChange={(changeEvent) => setPromotionTitle(changeEvent.target.value)} />
        </label>
        <label>
          {t("promotionDetails")}
          <input value={promotionDetails} onChange={(changeEvent) => setPromotionDetails(changeEvent.target.value)} />
        </label>
        <button type="submit" className="table-primary">
          {t("addPromotion")}
        </button>
      </form>
      <ul className="connected-list">
        {(lodgeService?.promotions ?? []).map((promotion) => (
          <li key={promotion.id}>
            <span>
              <strong>{promotion.title}</strong>
              {promotion.details ? ` · ${promotion.details}` : ""}
            </span>
            <button
              type="button"
              className="table-secondary"
              onClick={() => {
                if (!lodgeService) {
                  return;
                }
                saveLodgeService({
                  ...lodgeService,
                  promotions: lodgeService.promotions.map((currentPromotion) =>
                    currentPromotion.id === promotion.id
                      ? { ...currentPromotion, active: !currentPromotion.active }
                      : currentPromotion,
                  ),
                });
              }}
            >
              {promotion.active ? t("showPromotion") : t("orderUpdatesNo")}
            </button>
          </li>
        ))}
      </ul>
      <h3>{t("customerList")}</h3>
      <ul className="connected-list">
        {customerEmails(lodgeService?.orders ?? []).length === 0 ? <li>{t("noCustomers")}</li> : null}
        {customerEmails(lodgeService?.orders ?? []).map((emailAddress) => (
          <li key={emailAddress}>
            <span>{emailAddress}</span>
          </li>
        ))}
      </ul>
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
  const { lodgeService, saveLodgeService } = useLodgeService();
  const [cardTerminalName, setCardTerminalName] = useState("");

  useEffect(() => {
    if (lodgeService) {
      setCardTerminalName(lodgeService.paymentSetup.cardTerminalName);
    }
  }, [lodgeService]);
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
      {lodgeService ? (
        <form
          className="connected-form table-add"
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault();
            saveLodgeService({
              ...lodgeService,
              paymentSetup: { ...lodgeService.paymentSetup, cardTerminalName: cardTerminalName.trim() },
            });
          }}
        >
          <label>
            <input
              type="checkbox"
              checked={lodgeService.paymentSetup.cashEnabled}
              onChange={(changeEvent) =>
                saveLodgeService({
                  ...lodgeService,
                  paymentSetup: { ...lodgeService.paymentSetup, cashEnabled: changeEvent.target.checked },
                })
              }
            />
            {t("acceptCash")}
          </label>
          <label>
            <input
              type="checkbox"
              checked={lodgeService.paymentSetup.cardEnabled}
              onChange={(changeEvent) =>
                saveLodgeService({
                  ...lodgeService,
                  paymentSetup: { ...lodgeService.paymentSetup, cardEnabled: changeEvent.target.checked },
                })
              }
            />
            {t("acceptCard")}
          </label>
          <label>
            {t("cardTerminal")}
            <input value={cardTerminalName} onChange={(changeEvent) => setCardTerminalName(changeEvent.target.value)} />
          </label>
          <button type="submit" className="table-primary">
            {t("savePayments")}
          </button>
        </form>
      ) : null}
    </section>
  );
}

function customerEmails(orders: { guestEmail: string; deleted: boolean }[]): string[] {
  return [...new Set(orders.filter((foodOrder) => !foodOrder.deleted).map((foodOrder) => foodOrder.guestEmail.trim().toLowerCase()))].filter(
    (emailAddress) => emailAddress.length > 0,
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
  const [taxRate, setTaxRate] = useState("15");
  const [openingHours, setOpeningHours] = useState<OpeningDay[]>([]);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    const session = readLodgeSession();
    setEmailAddress(session?.emailAddress ?? "");
  }, []);

  useEffect(() => {
    if (lodgeService) {
      setLodgeName(lodgeService.lodgeName);
      setTaxRate(String(normalizeTaxRate(lodgeService.taxRatePercent)));
      setOpeningHours(lodgeService.openingHours);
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
    const taxRatePercent = Number(taxRate);
    if (!Number.isFinite(taxRatePercent) || taxRatePercent < 0 || taxRatePercent > 100) {
      setFormError(t("taxRate"));
      return;
    }
    setFormError("");
    const renamedLodge = renameLodge(lodgeService, lodgeName);
    saveLodgeService({ ...renamedLodge, taxRatePercent, openingHours });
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
        <label>
          {t("taxRate")}
          <input value={taxRate} inputMode="decimal" onChange={(changeEvent) => setTaxRate(changeEvent.target.value)} />
        </label>
        {openingHours.map((openingDay) => (
          <label key={openingDay.day}>
            {openingDay.day}
            <input
              type="time"
              value={openingDay.opens}
              aria-label={t("opensAt")}
              onChange={(changeEvent) =>
                setOpeningHours((currentHours) =>
                  currentHours.map((currentDay) =>
                    currentDay.day === openingDay.day ? { ...currentDay, opens: changeEvent.target.value } : currentDay,
                  ),
                )
              }
            />
            <input
              type="time"
              value={openingDay.closes}
              aria-label={t("closesAt")}
              onChange={(changeEvent) =>
                setOpeningHours((currentHours) =>
                  currentHours.map((currentDay) =>
                    currentDay.day === openingDay.day ? { ...currentDay, closes: changeEvent.target.value } : currentDay,
                  ),
                )
              }
            />
          </label>
        ))}
        <button type="submit" className="table-primary">
          {t("saveProfile")}
        </button>
        {formError ? <p className="table-form-error">{formError}</p> : null}
      </form>
    </section>
  );
}
