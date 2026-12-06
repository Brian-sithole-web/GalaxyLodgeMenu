import type { ChartTableRow, DashboardChartMetric } from "@/lib/lodgeService";

/**
 * The words printed on the downloaded chart.
 * They come from the language the dashboard is using.
 */
export type ChartDownloadCopy = {
  title: string;
  periodHeading: string;
  periodLabel: string;
  date: string;
  orders: string;
  revenue: string;
  customers: string;
  noRecords: string;
};

export type ChartDownloadTotals = {
  orderCount: number;
  revenue: number;
  customerCount: number;
};

const chartFileBase = "orders-revenue-customers";
const chartWidth = 960;
const plotLeft = 72;
const plotRight = 928;
const plotTop = 148;
const plotBottom = 360;

/** Helper. Keeps a label from being read as SVG markup. */
function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Helper. Quotes a spreadsheet cell when it contains a comma or a quote. */
function escapeCsvField(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Helper. Writes an invoice date as MM/DD/YYYY without shifting the day for a time zone. */
function formatChartDate(orderedOn: string): string {
  const [year, month, day] = orderedOn.split("-");
  if (!year || !month || !day) {
    return orderedOn;
  }
  return `${month}/${day}/${year}`;
}

/** Helper. Money in the file uses two decimals so a spreadsheet can add the column. */
function formatMoney(amount: number): string {
  return amount.toFixed(2);
}

/** Helper. The number the bar uses for the metric currently on screen. */
function metricValue(chartRow: ChartTableRow, chartMetric: DashboardChartMetric): number {
  if (chartMetric === "orders") {
    return chartRow.orderCount;
  }
  if (chartMetric === "revenue") {
    return chartRow.revenue;
  }
  return chartRow.customerCount;
}

/** Helper. Orders and customers are whole counts. Revenue keeps cents. */
function formatMetricValue(value: number, chartMetric: DashboardChartMetric): string {
  if (chartMetric === "revenue") {
    return formatMoney(value);
  }
  return String(Math.round(value));
}

/**
 * Helper. The spreadsheet. The top block is the period totals.
 * The table under it is one row per day for Orders, Revenue, and Customers.
 */
export function buildChartCsv(chartRows: ChartTableRow[], copy: ChartDownloadCopy, totals: ChartDownloadTotals): string {
  const lines = [
    [copy.periodHeading, copy.periodLabel],
    [copy.orders, String(totals.orderCount)],
    [`${copy.revenue} (ZAR)`, formatMoney(totals.revenue)],
    [copy.customers, String(totals.customerCount)],
    ["", ""],
    [copy.date, copy.orders, `${copy.revenue} (ZAR)`, copy.customers],
    ...chartRows.map((chartRow) => [
      formatChartDate(chartRow.orderedOn),
      String(chartRow.orderCount),
      formatMoney(chartRow.revenue),
      String(chartRow.customerCount),
    ]),
  ];

  if (chartRows.length === 0) {
    lines.push([copy.noRecords, "", "", ""]);
  }

  const csvBody = lines.map((line) => line.map((cell) => escapeCsvField(cell)).join(",")).join("\r\n");
  return `\uFEFF${csvBody}\r\n`;
}

/**
 * Helper. The picture shared by the SVG and PNG downloads.
 * The bars follow the metric on screen. The table under them lists all three metrics.
 */
export function buildChartSvg(
  chartRows: ChartTableRow[],
  chartMetric: DashboardChartMetric,
  axisCeiling: number,
  copy: ChartDownloadCopy,
  totals: ChartDownloadTotals,
): { markup: string; chartWidth: number; chartHeight: number } {
  const safeCeiling = axisCeiling > 0 ? axisCeiling : 5;
  const tableTop = 408;
  const rowHeight = 32;
  const bodyRowCount = Math.max(chartRows.length, 1);
  const chartHeight = tableTop + 40 + bodyRowCount * rowHeight + 24;
  const plotHeight = plotBottom - plotTop;
  const axisTicks = [5, 4, 3, 2, 1, 0].map((step) => (safeCeiling * step) / 5);
  const slotCount = Math.max(chartRows.length, 1);
  const slotWidth = (plotRight - plotLeft) / slotCount;
  const barWidth = Math.min(48, slotWidth * 0.46);

  const gridLines = axisTicks
    .map((axisTick) => {
      const y = plotBottom - (axisTick / safeCeiling) * plotHeight;
      return `<line x1="${plotLeft}" y1="${y}" x2="${plotRight}" y2="${y}" stroke="#e8eef4"/>
        <text x="${plotLeft - 10}" y="${y + 4}" text-anchor="end" font-size="12" fill="#94a3b8">${Math.round(axisTick)}</text>`;
    })
    .join("");

  const bars = chartRows
    .map((chartRow, barIndex) => {
      const value = metricValue(chartRow, chartMetric);
      const barHeight = (value / safeCeiling) * plotHeight;
      const x = plotLeft + slotWidth * barIndex + (slotWidth - barWidth) / 2;
      const y = plotBottom - barHeight;
      const dateLabel = chartRows.length <= 16 ? formatChartDate(chartRow.orderedOn) : "";
      const valueLabel = chartRows.length <= 12 ? formatMetricValue(value, chartMetric) : "";
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${Math.max(barHeight, 0).toFixed(1)}" rx="2" fill="#c5d2e0"/>
        <text x="${(x + barWidth / 2).toFixed(1)}" y="${plotBottom + 18}" text-anchor="middle" font-size="11" fill="#64748b">${escapeXml(dateLabel)}</text>
        <text x="${(x + barWidth / 2).toFixed(1)}" y="${Math.max(y - 6, plotTop + 14).toFixed(1)}" text-anchor="middle" font-size="11" fill="#334155">${escapeXml(valueLabel)}</text>`;
    })
    .join("");

  const emptyNote =
    chartRows.length === 0
      ? `<text x="${(plotLeft + plotRight) / 2}" y="${(plotTop + plotBottom) / 2}" text-anchor="middle" font-size="14" fill="#5f6d7e">${escapeXml(copy.noRecords)}</text>`
      : "";

  const tableRows = chartRows
    .map((chartRow, rowIndex) => {
      const rowTop = tableTop + 40 + rowIndex * rowHeight;
      const textY = rowTop + 21;
      const stripe = rowIndex % 2 === 0 ? "#ffffff" : "#f8fafc";
      return `<rect x="32" y="${rowTop}" width="896" height="${rowHeight}" fill="${stripe}"/>
        <text x="48" y="${textY}" font-size="13" fill="#334155">${escapeXml(formatChartDate(chartRow.orderedOn))}</text>
        <text x="280" y="${textY}" font-size="13" fill="#334155">${chartRow.orderCount}</text>
        <text x="480" y="${textY}" font-size="13" fill="#334155">${formatMoney(chartRow.revenue)}</text>
        <text x="700" y="${textY}" font-size="13" fill="#334155">${chartRow.customerCount}</text>`;
    })
    .join("");

  const emptyTableRow =
    chartRows.length === 0
      ? `<text x="48" y="${tableTop + 62}" font-size="13" fill="#5f6d7e">${escapeXml(copy.noRecords)}</text>`
      : "";

  const markup = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${chartWidth}" height="${chartHeight}" viewBox="0 0 ${chartWidth} ${chartHeight}" style="font-family: Segoe UI, Helvetica, Arial, sans-serif">
  <rect width="100%" height="100%" fill="#ffffff"/>
  <text x="32" y="36" font-size="20" font-weight="600" fill="#1f2937">${escapeXml(copy.title)}</text>
  <text x="32" y="60" font-size="13" fill="#64748b">${escapeXml(copy.periodHeading)}: ${escapeXml(copy.periodLabel)}</text>
  <text x="32" y="108" font-size="14" fill="#334155">${escapeXml(copy.orders)} ${totals.orderCount}</text>
  <text x="240" y="108" font-size="14" fill="#334155">${escapeXml(copy.revenue)} ${formatMoney(totals.revenue)} ZAR</text>
  <text x="560" y="108" font-size="14" fill="#334155">${escapeXml(copy.customers)} ${totals.customerCount}</text>
  ${gridLines}
  ${bars}
  ${emptyNote}
  <rect x="32" y="${tableTop}" width="896" height="36" fill="#f8fafc"/>
  <text x="48" y="${tableTop + 23}" font-size="13" font-weight="600" fill="#1f2937">${escapeXml(copy.date)}</text>
  <text x="280" y="${tableTop + 23}" font-size="13" font-weight="600" fill="#1f2937">${escapeXml(copy.orders)}</text>
  <text x="480" y="${tableTop + 23}" font-size="13" font-weight="600" fill="#1f2937">${escapeXml(copy.revenue)} (ZAR)</text>
  <text x="700" y="${tableTop + 23}" font-size="13" font-weight="600" fill="#1f2937">${escapeXml(copy.customers)}</text>
  ${tableRows}
  ${emptyTableRow}
</svg>`;

  return { markup, chartWidth, chartHeight };
}

/** Command. Saves a file in this browser. Nothing is uploaded. */
export function saveDownload(fileName: string, fileBlob: Blob): void {
  const fileUrl = URL.createObjectURL(fileBlob);
  const downloadLink = document.createElement("a");
  downloadLink.href = fileUrl;
  downloadLink.download = fileName;
  document.body.append(downloadLink);
  downloadLink.click();
  downloadLink.remove();
  URL.revokeObjectURL(fileUrl);
}

/** Command. Draws the SVG onto a canvas and saves the PNG. */
export function downloadChartPng(svgMarkup: string, pictureWidth: number, pictureHeight: number): void {
  const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);
  const chartImage = new Image();

  chartImage.onload = () => {
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = pictureWidth * scale;
    canvas.height = pictureHeight * scale;
    const context = canvas.getContext("2d");
    if (!context) {
      URL.revokeObjectURL(svgUrl);
      return;
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(chartImage, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((pngBlob) => {
      if (pngBlob) {
        saveDownload(`${chartFileBase}.png`, pngBlob);
      }
      URL.revokeObjectURL(svgUrl);
    }, "image/png");
  };

  chartImage.onerror = () => {
    URL.revokeObjectURL(svgUrl);
  };
  chartImage.src = svgUrl;
}

/**
 * Command. Writes the chart as SVG, PNG, or CSV.
 * SVG and PNG are the picture. CSV is the same numbers in a spreadsheet.
 */
export function downloadChartFile(
  format: "svg" | "png" | "csv",
  chartRows: ChartTableRow[],
  chartMetric: DashboardChartMetric,
  axisCeiling: number,
  copy: ChartDownloadCopy,
  totals: ChartDownloadTotals,
): void {
  if (format === "csv") {
    saveDownload(
      `${chartFileBase}.csv`,
      new Blob([buildChartCsv(chartRows, copy, totals)], { type: "text/csv;charset=utf-8" }),
    );
    return;
  }

  const chartPicture = buildChartSvg(chartRows, chartMetric, axisCeiling, copy, totals);
  if (format === "svg") {
    saveDownload(
      `${chartFileBase}.svg`,
      new Blob([chartPicture.markup], { type: "image/svg+xml;charset=utf-8" }),
    );
    return;
  }

  downloadChartPng(chartPicture.markup, chartPicture.chartWidth, chartPicture.chartHeight);
}
