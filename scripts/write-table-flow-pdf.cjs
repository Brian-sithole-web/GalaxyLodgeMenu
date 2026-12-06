const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");

const outputPath = path.join(__dirname, "..", "docs", "table-management-flow.pdf");
const document = new PDFDocument({ size: "A4", margin: 40 });
const ink = "#1f2937";
const muted = "#64748b";
const teal = "#0f766e";
const pale = "#f0fdfa";
const amber = "#fffbeb";
const white = "#ffffff";

document.pipe(fs.createWriteStream(outputPath));

function paintBox(x, y, width, height, title, lines, fill) {
  document.save();
  document.roundedRect(x, y, width, height, 8).fillAndStroke(fill, teal);
  document.fillColor(teal).font("Helvetica-Bold").fontSize(11);
  document.text(title, x + 12, y + 10, { width: width - 24, lineBreak: false });
  document.fillColor(ink).font("Helvetica").fontSize(9);
  lines.forEach((line, index) => {
    document.text(line, x + 12, y + 28 + index * 13, { width: width - 24 });
  });
  document.restore();
}

function paintArrowDown(x, y, length) {
  document.save();
  document.strokeColor(teal).lineWidth(1.4);
  document.moveTo(x, y).lineTo(x, y + length).stroke();
  document.moveTo(x - 4, y + length - 6).lineTo(x, y + length).lineTo(x + 4, y + length - 6).stroke();
  document.restore();
}

function paintArrowRight(x, y, length) {
  document.save();
  document.strokeColor(teal).lineWidth(1.4);
  document.moveTo(x, y).lineTo(x + length, y).stroke();
  document.moveTo(x + length - 6, y - 4).lineTo(x + length, y).lineTo(x + length - 6, y + 4).stroke();
  document.restore();
}

document.fillColor(ink).font("Helvetica-Bold").fontSize(20);
document.text("Galaxy Lodge Menu", 40, 36, { lineBreak: false });
document.fillColor(teal).fontSize(14);
document.text("Table management structure", 40, 62, { lineBreak: false });
document.fillColor(muted).font("Helvetica").fontSize(10);
document.text(
  "Tables and food orders are one record. Seating a table writes the invoice. The floor and Food orders read that same record.",
  40,
  86,
  { width: 515 },
);

paintBox(188, 140, 220, 62, "Staff", ["Opens Table Management from the left navigation."], white);
paintArrowDown(298, 202, 22);
paintBox(148, 228, 300, 76, "Table Management", ["Floor of tables: available, reserved, or occupied.", "Actions: seat, reserve, release, clear, history."], pale);
paintArrowDown(298, 304, 22);
paintBox(108, 330, 380, 90, "Shared record  ·  galaxylodge-service", ["Stored in this browser only. No server is called.", "Tables: name, seats, status, and the live invoice id.", "Orders: invoice, total, paid status, progress, and table id."], white);
paintArrowDown(188, 420, 22);
paintArrowDown(408, 420, 22);
paintBox(48, 446, 230, 78, "Food orders", ["The invoice list. Filters, paid status,", "and order status. Move, delete, or restore", "writes back onto the same record."], pale);
paintBox(318, 446, 230, 78, "Table history", ["Every invoice that sat at that table.", "Includes cleared and deleted invoices.", "Each row opens the invoice."], amber);

document.fillColor(muted).font("Helvetica").fontSize(9);
document.text("A completed invoice does not free the table. Staff clear the table when the party leaves.", 40, 548, { width: 515 });
document.text("Deleting the live invoice frees the table. Restoring it seats the party again only if that table is still free.", 40, 564, { width: 515 });
document.text("Pickup and delivery invoices have no table until someone moves them onto one.", 40, 580, { width: 515 });

document.addPage();
document.fillColor(ink).font("Helvetica-Bold").fontSize(18);
document.text("Action flow", 40, 36, { lineBreak: false });
document.fillColor(muted).font("Helvetica").fontSize(10);
document.text("Follow one table from empty to seated, then back to the floor.", 40, 62, { width: 515 });

paintBox(40, 96, 150, 58, "Available", ["Empty table on the floor."], white);
paintArrowRight(190, 125, 28);
paintBox(222, 96, 150, 58, "Reserved", ["Held. No invoice yet."], amber);
paintArrowRight(372, 125, 28);
paintBox(404, 96, 150, 58, "Available", ["Release returns it here."], white);

document.fillColor(teal).font("Helvetica-Bold").fontSize(9);
document.text("Reserve", 196, 108, { lineBreak: false });
document.text("Release", 376, 108, { lineBreak: false });

paintArrowDown(115, 154, 24);
document.fillColor(teal).font("Helvetica").fontSize(9);
document.text("Seat guests", 128, 158, { lineBreak: false });

paintBox(40, 186, 250, 88, "Seat guests", ["From an available or reserved table.", "Optional email. Opening total in rand,", "or zero if left blank.", "Creates a cash, unpaid, received invoice."], pale);
paintArrowRight(290, 230, 28);
paintBox(322, 186, 232, 88, "Occupied + invoice", ["Table status becomes occupied.", "Food orders shows the new invoice.", "Delivery method is the table name.", "Open order jumps to that invoice."], white);

const steps = [
  ["1  Open order", "From the occupied card. Food orders opens already filtered to that invoice."],
  ["2  Change status", "Paid or Completed on Food orders updates the invoice. The table stays occupied."],
  ["3  Clear table", "Party has left. The table becomes available. The invoice stays in Food orders and in History."],
  ["4  History", "Lists every invoice for this table, newest first, including cleared and deleted ones."],
  ["5  Delete invoice", "The invoice moves to Deleted Orders and the table is freed if this was the live party."],
  ["6  Restore invoice", "The invoice returns. If its table is still free, the party is seated there again."],
  ["7  Move to table", "From the invoice details. The old table is freed and the new free table becomes occupied."],
  ["8  Add or remove", "Add needs a unique name and 1 to 20 seats. Remove is only allowed on an available table."],
];

steps.forEach((step, index) => {
  const column = index % 2;
  const row = Math.floor(index / 2);
  const x = 40 + column * 270;
  const y = 296 + row * 88;
  paintBox(x, y, 255, 80, step[0], [step[1]], index % 2 === 0 ? white : pale);
});

document.fillColor(muted).font("Helvetica").fontSize(8);
document.text("Galaxy Lodge Menu  ·  Table management flow  ·  This browser record, not a server", 40, 800, {
  lineBreak: false,
});

document.end();

document.on("end", () => {
  process.stdout.write(`${outputPath}\n`);
});
