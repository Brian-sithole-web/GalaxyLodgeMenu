"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useLodgeService } from "@/components/floor/useLodgeService";
import { downloadChartFile } from "@/components/portal/chartDownload";
import { IntroActions } from "@/components/portal/IntroActions";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { readLodgeSession } from "@/lib/lodgeSession";
import {
  belongsToSelectedStore,
  chartTableByDate,
  chartValuesByDate,
  formatOrderTotal,
  listLodgeStores,
  mostSoldFoods,
  ordersForPeriod,
  summarizeOrders,
  type ChartTableRow,
  type DashboardChartMetric,
  type LodgeStore,
  type ServicePeriod,
} from "@/lib/lodgeService";

const reportPeriods: { id: ServicePeriod; labelKey: "today" | "week" | "month" | "all" }[] = [
  { id: "today", labelKey: "today" },
  { id: "week", labelKey: "week" },
  { id: "month", labelKey: "month" },
  { id: "all", labelKey: "all" },
];

/**
 * Client screen in src/components/portal.
 * The signed-in dashboard. The top strip is the welcome, the period switch, and the summary totals.
 * The chart row under it is Total Orders, QR Scan Count, and Most Sold Foods.
 * Order, revenue, and customer totals come from the same invoices as Food orders.
 */
export function PortalHome() {
  const [reportPeriod, setReportPeriod] = useState<ServicePeriod>("all");
  const [selectedStoreId, setSelectedStoreId] = useState("all");
  const [chartMetric, setChartMetric] = useState<DashboardChartMetric>("orders");
  const [dateRangeLabel, setDateRangeLabel] = useState("");
  const { t } = useLanguage();
  const { lodgeService } = useLodgeService();
  const [greetingName, setGreetingName] = useState("");
  const stores = lodgeService ? listLodgeStores(lodgeService) : [];
  const scopedOrders = lodgeService
    ? lodgeService.orders.filter((foodOrder) => belongsToSelectedStore(foodOrder.storeId, selectedStoreId, stores))
    : [];
  const periodOrders = ordersForPeriod(scopedOrders, reportPeriod, new Date());
  const feedbackCount = (lodgeService?.feedbackNotes ?? []).filter((guestFeedback) =>
    belongsToSelectedStore(guestFeedback.storeId, selectedStoreId, stores),
  ).length;
  const orderSummary = summarizeOrders(periodOrders);
  const soldDishes = mostSoldFoods(periodOrders);
  const chartPoints = chartValuesByDate(periodOrders, chartMetric);
  const chartRows = chartTableByDate(periodOrders);
  const peakChartValue = Math.max(0, ...chartPoints.map((chartPoint) => chartPoint.value));
  const axisCeiling = chartPoints.length > 0 ? niceChartCeiling(peakChartValue) : 50;
  const axisTicks = [5, 4, 3, 2, 1, 0].map((step) => (axisCeiling * step) / 5);
  const chartTitleKey = chartMetric === "orders" ? "totalOrders" : chartMetric;

  useEffect(() => {
    const session = readLodgeSession();
    setGreetingName(session ? nameFromEmailAddress(session.emailAddress) : "there");
  }, []);

  useEffect(() => {
    setDateRangeLabel(reportPeriod === "all" ? "" : formatReportRange(reportPeriod, new Date()));
  }, [reportPeriod]);

  const welcomeLine = greetingName ? t("welcomeNamed", { name: greetingName }) : t("welcomePlain");

  return (
    <div className="dashboard-home">
      <header className="dashboard-intro">
        <div>
          <h2>
            {t("navDashboard")}
            <InfoMark />
          </h2>
          <p>{welcomeLine}</p>
        </div>
        <IntroActions />
      </header>

      <div className="dashboard-filters">
        <div className="period-switch" role="group" aria-label={t("reportPeriod")}>
          {reportPeriods.map((period) => {
            const selected = period.id === reportPeriod;
            return (
              <button
                key={period.id}
                type="button"
                className={selected ? "period-button selected" : "period-button"}
                aria-pressed={selected}
                onClick={() => setReportPeriod(period.id)}
              >
                {t(period.labelKey)}
              </button>
            );
          })}
        </div>
        <p className="dashboard-range">{reportPeriod === "all" ? t("all") : dateRangeLabel}</p>
        <StoreFilter stores={stores} selectedStoreId={selectedStoreId} onSelectStore={setSelectedStoreId} />
      </div>

      <section className="summary-grid" aria-label={t("summary")}>
        <article className="summary-card orders">
          <span className="summary-icon">
            <WalletIcon />
          </span>
          <div>
            <p className="summary-value">
              {orderSummary.orderCount}
              <span className="trend-mark" aria-hidden="true">
                <TrendIcon direction={orderSummary.orderCount > 0 ? "up" : "down"} />
              </span>
            </p>
            <p className="summary-label">{t("totalOrders")}</p>
          </div>
        </article>
        <article className="summary-card revenue">
          <span className="summary-icon">
            <RevenueIcon />
          </span>
          <div>
            <p className="summary-value">
              {formatOrderTotal(orderSummary.revenue)}
              <span className="trend-mark" aria-hidden="true">
                <TrendIcon direction={orderSummary.revenue > 0 ? "up" : "down"} />
              </span>
            </p>
            <p className="summary-label">{t("revenue")}</p>
          </div>
        </article>
        <div className="summary-side">
          <article className="summary-card customers">
            <span className="summary-icon">
              <CustomersIcon />
            </span>
            <div>
              <p className="summary-value">{orderSummary.customerCount}</p>
              <p className="summary-label">{t("customers")}</p>
            </div>
          </article>
          <article className="summary-card feedback">
            <span className="summary-icon">
              <ThumbIcon />
            </span>
            <div>
              <p className="summary-value">{feedbackCount}</p>
              <p className="summary-label">{t("feedback")}</p>
            </div>
          </article>
        </div>
      </section>

      <section className="dashboard-board" aria-label={t("dashboardCharts")}>
      <article className="dashboard-card orders-card">
        <header className="orders-card-header">
          <h2>{t(chartTitleKey)}</h2>
          <OrdersFilter chartMetric={chartMetric} onChartMetricChange={setChartMetric} />
        </header>
        <div className="orders-plot">
          <div className="orders-y-axis" aria-hidden="true">
            {axisTicks.map((axisTick) => (
              <span key={axisTick}>{formatAxisTick(axisTick)}</span>
            ))}
          </div>
          <div className="orders-plot-area">
            <div className="orders-grid" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <div className="orders-bars" aria-hidden={chartPoints.length === 0}>
              {(chartPoints.length > 0 ? chartPoints.map((chartPoint) => chartPoint.value) : emptyChartBarHeights).map(
                (barHeight, barIndex) => (
                  <span
                    key={chartPoints[barIndex]?.orderedOn ?? `empty-${barHeight}`}
                    className="orders-bar"
                    style={{ height: `${(barHeight / (chartPoints.length > 0 ? axisCeiling : 50)) * 100}%` }}
                  />
                ),
              )}
            </div>
            {chartPoints.length === 0 ? <EmptyRecords /> : null}
            <ChartDownloadMenu
              chartRows={chartRows}
              chartMetric={chartMetric}
              chartTitle={t(chartTitleKey)}
              periodLabel={reportPeriod === "all" ? t("all") : dateRangeLabel}
              axisCeiling={axisCeiling}
              orderCount={orderSummary.orderCount}
              revenue={orderSummary.revenue}
              customerCount={orderSummary.customerCount}
            />
          </div>
        </div>
      </article>
      <div className="dashboard-side">
        <InsightCard title={t("qrScanCount")}>
          <p className="summary-value">{lodgeService?.qrScanCount ?? 0}</p>
        </InsightCard>
        <InsightCard title={t("mostSoldFoods")}>
          {soldDishes.length === 0 ? (
            <EmptyRecords />
          ) : (
            <ul className="connected-list">
              {soldDishes.map((soldDish) => (
                <li key={soldDish.itemName}>
                  <span>{soldDish.itemName}</span>
                  <strong>{t("soldCount", { count: soldDish.quantity })}</strong>
                </li>
              ))}
            </ul>
          )}
        </InsightCard>
      </div>
    </section>
    </div>
  );
}

/**
 * Helper. Turns the signed-in email into the name on the welcome line.
 * Uses the part before @, split on dots, dashes, and camel case.
 */
function nameFromEmailAddress(emailAddress: string): string {
  const localPart = emailAddress.split("@")[0] ?? "";
  const words = localPart
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .split(/[._+-]+/)
    .flatMap((word) => word.split(" "))
    .filter((word) => word.length > 0);

  if (words.length === 0) {
    return "there";
  }

  return words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Helper. The date line next to Today, Week, and Month.
 * Week runs Monday through Sunday. Month is the first day through the last day.
 */
function formatReportRange(period: Exclude<ServicePeriod, "all">, today: Date): string {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const end = new Date(start);

  if (period === "week") {
    const weekday = start.getDay();
    const daysSinceMonday = weekday === 0 ? 6 : weekday - 1;
    start.setDate(start.getDate() - daysSinceMonday);
    end.setTime(start.getTime());
    end.setDate(start.getDate() + 6);
  } else if (period === "month") {
    start.setDate(1);
    end.setMonth(start.getMonth() + 1, 0);
  }

  return `${formatMonthDayYear(start)} - ${formatMonthDayYear(end)}`;
}

/** Helper. Writes a date as MM/DD/YYYY, the same shape as the dashboard range. */
function formatMonthDayYear(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}/${day}/${date.getFullYear()}`;
}

/**
 * Custom hook in src/components/portal/PortalHome.tsx.
 * Opens a small menu and closes it on an outside click or Escape.
 */
function useDismissableMenu() {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    /** Event handler. Closes the menu when the pointer lands outside it. */
    function handlePointerDown(pointerEvent: PointerEvent) {
      if (!menuRef.current?.contains(pointerEvent.target as Node)) {
        setMenuOpen(false);
      }
    }

    /** Event handler. Closes the menu on Escape. */
    function handleKeyDown(keyEvent: KeyboardEvent) {
      if (keyEvent.key === "Escape") {
        setMenuOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return { menuOpen, setMenuOpen, menuRef, menuId };
}

/** Heights of the faint bars drawn behind the empty message. They are a chart silhouette, not live totals. */
const emptyChartBarHeights = [10, 7, 20, 15, 29, 40, 35];

const chartMetrics: { id: DashboardChartMetric; labelKey: "orders" | "revenue" | "customers" }[] = [
  { id: "orders", labelKey: "orders" },
  { id: "revenue", labelKey: "revenue" },
  { id: "customers", labelKey: "customers" },
];

/**
 * Helper. Rounds the chart top up to a clean step so the axis labels stay even.
 * Small counts keep the 5 or 50 scale the empty chart already uses.
 */
function niceChartCeiling(peakValue: number): number {
  if (peakValue <= 5) {
    return 5;
  }
  if (peakValue <= 10) {
    return 10;
  }
  if (peakValue <= 50) {
    return 50;
  }

  const magnitude = 10 ** Math.floor(Math.log10(peakValue));
  const normalizedPeak = peakValue / magnitude;
  const niceNormalized = normalizedPeak <= 2 ? 2 : normalizedPeak <= 5 ? 5 : 10;
  return niceNormalized * magnitude;
}

/** Helper. Writes an axis tick as a whole number. The scale is already a clean step. */
function formatAxisTick(axisTick: number): string {
  return String(Math.round(axisTick));
}

/**
 * Presentational component in src/components/portal/PortalHome.tsx.
 * One of the two stacked cards on the right of the dashboard.
 */
function InsightCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="dashboard-card insight-card">
      <h2>{title}</h2>
      {children}
    </article>
  );
}

/**
 * Presentational component in src/components/portal/PortalHome.tsx.
 * The cloche mark and the "No records available" line used on every empty card.
 */
function EmptyRecords() {
  const { t } = useLanguage();

  return (
    <div className="record-empty">
      <ClocheIcon />
      <p>{t("noRecords")}</p>
    </div>
  );
}

/**
 * Control in src/components/portal/PortalHome.tsx.
 * The chart menu on the dashboard plot. Orders, Revenue, and Customers each redraw the bars.
 */
function OrdersFilter({
  chartMetric,
  onChartMetricChange,
}: {
  chartMetric: DashboardChartMetric;
  onChartMetricChange: (chartMetric: DashboardChartMetric) => void;
}) {
  const { t } = useLanguage();
  const { menuOpen, setMenuOpen, menuRef, menuId } = useDismissableMenu();
  const selectedMetric = chartMetrics.find((metric) => metric.id === chartMetric) ?? chartMetrics[0];

  return (
    <div className="orders-filter" ref={menuRef}>
      <button
        type="button"
        className={menuOpen ? "orders-filter-button open" : "orders-filter-button"}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-controls={menuId}
        onClick={() => setMenuOpen((currentlyOpen) => !currentlyOpen)}
      >
        {t(selectedMetric.labelKey)}
        <ChevronIcon />
      </button>
      {menuOpen ? (
        <div className="orders-filter-menu" id={menuId} role="menu">
          {chartMetrics.map((metric) => {
            const selected = metric.id === chartMetric;
            return (
              <button
                key={metric.id}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                className={selected ? "orders-filter-option selected" : "orders-filter-option"}
                onClick={() => {
                  onChartMetricChange(metric.id);
                  setMenuOpen(false);
                }}
              >
                {t(metric.labelKey)}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Control in src/components/portal/PortalHome.tsx.
 * The store menu on the filter row. All is the whole book. Each other row is one store from the lodge record.
 */
function StoreFilter({
  stores,
  selectedStoreId,
  onSelectStore,
}: {
  stores: LodgeStore[];
  selectedStoreId: string;
  onSelectStore: (storeId: string) => void;
}) {
  const { t } = useLanguage();
  const { menuOpen, setMenuOpen, menuRef, menuId } = useDismissableMenu();
  const selectedStore = stores.find((store) => store.id === selectedStoreId);
  const buttonLabel = selectedStore?.name ?? t("all");

  /** Event handler. Keeps the chosen store and closes the menu. */
  function chooseStore(storeId: string) {
    onSelectStore(storeId);
    setMenuOpen(false);
  }

  return (
    <div className="store-filter" ref={menuRef}>
      <button
        type="button"
        className={menuOpen ? "store-filter-button open" : "store-filter-button"}
        aria-label={t("storeFilter")}
        aria-expanded={menuOpen}
        aria-haspopup="listbox"
        aria-controls={menuId}
        onClick={() => setMenuOpen((currentlyOpen) => !currentlyOpen)}
      >
        <StoreIcon />
        {buttonLabel}
        <ChevronIcon />
      </button>
      {menuOpen ? (
        <div className="store-filter-menu" id={menuId} role="listbox" aria-label={t("storeFilter")}>
          <button
            type="button"
            role="option"
            aria-selected={selectedStoreId === "all"}
            className={selectedStoreId === "all" ? "orders-filter-option selected" : "orders-filter-option"}
            onClick={() => chooseStore("all")}
          >
            {t("all")}
          </button>
          {stores.map((store) => {
            const selected = store.id === selectedStoreId;
            return (
              <button
                key={store.id}
                type="button"
                role="option"
                aria-selected={selected}
                className={selected ? "orders-filter-option selected" : "orders-filter-option"}
                onClick={() => chooseStore(store.id)}
              >
                {store.name}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

/** Presentational helper. Green information mark beside the Dashboard title. */
function InfoMark() {
  return (
    <svg className="info-mark" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="8" fill="#14b8a6" />
      <path fill="#ffffff" d="M7.2 6.8h1.6V12H7.2zM7.1 4h1.8v1.7H7.1z" />
    </svg>
  );
}

/** Presentational helper. Store mark on the All filter. */
function StoreIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M4 9 5.2 4h13.6L20 9v2a3 3 0 0 1-2 .8 3 3 0 0 1-2-.8 3 3 0 0 1-4 0 3 3 0 0 1-2 .8 3 3 0 0 1-2-.8 3 3 0 0 1-2 .8A3 3 0 0 1 4 11zm2 3.2V20h5v-4h2v4h5v-7.5a5 5 0 0 1-1.6.3 5 5 0 0 1-3.4-1.3 5 5 0 0 1-3.4 1.3 5 5 0 0 1-1.6-.3z" />
    </svg>
  );
}

/** Presentational helper. Wallet mark on the Total Orders summary. */
function WalletIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v2H6.5a.5.5 0 0 0 0 1H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6.5A2.5 2.5 0 0 1 4 17.5zM16 13.2a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z" />
    </svg>
  );
}

/** Presentational helper. Rand mark on the Revenue summary. */
function RevenueIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M7 4.2h6.3c2.8 0 4.6 1.6 4.6 4 0 2.1-1.3 3.5-3.3 3.9L19 19.8h-3.3l-3.8-7H9.8v7H7V4.2zm2.8 2.2v4.4h3.2c1.3 0 2.1-.6 2.1-1.7s-.8-1.7-2.1-1.7H9.8z"
      />
    </svg>
  );
}

/** Presentational helper. People mark on the Customers summary. */
function CustomersIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="9" cy="8" r="3" fill="currentColor" />
      <path fill="currentColor" d="M3.5 18.5c.7-2.8 2.8-4.2 5.5-4.2s4.8 1.4 5.5 4.2z" />
      <circle cx="16.5" cy="9" r="2.2" fill="currentColor" />
      <path fill="currentColor" d="M15.2 14.6c1.6.3 3 1.3 3.6 3.4h2.2c-.5-2.6-2.2-4.1-4.4-4.4z" />
    </svg>
  );
}

/** Presentational helper. Thumbs-up mark on the Feedback summary. */
function ThumbIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M8 10.2V20H5.5A1.5 1.5 0 0 1 4 18.5v-6.8A1.5 1.5 0 0 1 5.5 10.2zm3.2-6.1c.5 0 .8.4.8.9v.4l-.8 3.8H19a1.5 1.5 0 0 1 1.5 1.7l-1 6A1.5 1.5 0 0 1 18 18.5H10V9.4l1.6-4.6a.9.9 0 0 1 .6-.7z" />
    </svg>
  );
}

/** Presentational helper. The small arrow beside an empty total. */
function TrendIcon({ direction }: { direction: "up" | "down" }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true">
      <path
        fill="currentColor"
        d={direction === "down" ? "M2.2 4.2 6 8l3.8-3.8 1.1 1.1L6 10.2 1.1 5.3z" : "M2.2 7.8 6 4l3.8 3.8 1.1-1.1L6 1.8 1.1 6.7z"}
      />
    </svg>
  );
}

/** Presentational helper. The serving-cloche mark on an empty dashboard card. */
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

const chartDownloadChoices = [
  { id: "svg", labelKey: "downloadSvg" },
  { id: "png", labelKey: "downloadPng" },
  { id: "csv", labelKey: "downloadCsv" },
] as const;

/**
 * Control in src/components/portal/PortalHome.tsx.
 * The menu on the chart lines. SVG and PNG save the picture. CSV saves the same numbers as a spreadsheet.
 */
function ChartDownloadMenu({
  chartRows,
  chartMetric,
  chartTitle,
  periodLabel,
  axisCeiling,
  orderCount,
  revenue,
  customerCount,
}: {
  chartRows: ChartTableRow[];
  chartMetric: DashboardChartMetric;
  chartTitle: string;
  periodLabel: string;
  axisCeiling: number;
  orderCount: number;
  revenue: number;
  customerCount: number;
}) {
  const { t } = useLanguage();
  const { menuOpen, setMenuOpen, menuRef, menuId } = useDismissableMenu();

  /** Event handler. Builds the chosen file from the invoices already on this chart, then closes the menu. */
  function handleDownload(format: "svg" | "png" | "csv") {
    downloadChartFile(
      format,
      chartRows,
      chartMetric,
      axisCeiling,
      {
        title: chartTitle,
        periodHeading: t("reportPeriod"),
        periodLabel: periodLabel || t("all"),
        date: t("chartDate"),
        orders: t("orders"),
        revenue: t("revenue"),
        customers: t("customers"),
        noRecords: t("noRecords"),
      },
      { orderCount, revenue, customerCount },
    );
    setMenuOpen(false);
  }

  return (
    <div className="orders-chart-grip" ref={menuRef}>
      <button
        type="button"
        className="orders-chart-grip-button"
        aria-label={t("downloadChart")}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-controls={menuId}
        onClick={() => setMenuOpen((currentlyOpen) => !currentlyOpen)}
      >
        <ChartGripIcon />
      </button>
      {menuOpen ? (
        <div className="chart-download-menu" id={menuId} role="menu">
          {chartDownloadChoices.map((choice) => (
            <button
              key={choice.id}
              type="button"
              role="menuitem"
              className="chart-download-option"
              onClick={() => handleDownload(choice.id)}
            >
              {t(choice.labelKey)}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** Presentational helper. The small chart-menu mark at the top right of the orders plot. */
function ChartGripIcon() {
  return (
    <svg viewBox="0 0 16 12" aria-hidden="true">
      <path fill="currentColor" d="M0 1h16v1.6H0zm0 4.2h16v1.6H0zM0 9.4h16V11H0z" />
    </svg>
  );
}

/** Presentational helper. The chevron on the Orders button. */
function ChevronIcon() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true">
      <path fill="currentColor" d="M2.2 4.2 6 8l3.8-3.8 1.1 1.1L6 10.2 1.1 5.3z" />
    </svg>
  );
}
