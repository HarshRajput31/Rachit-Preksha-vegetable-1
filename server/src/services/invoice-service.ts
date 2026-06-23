import PDFDocument from "pdfkit";

/**
 * Invoice generation service.
 *
 * Produces a printable PDF invoice for a completed POS sale using pdfkit. The
 * returned `PDFDocument` is a readable stream the controller pipes directly to
 * the HTTP response (`application/pdf`); nothing is written to disk. Monetary
 * values are rendered in Indian Rupees (₹) (Requirement 9.2).
 */

const SHOP_NAME = "FreshVeg Connect";
const SHOP_TAGLINE = "Fresh vegetables, delivered.";

/** A single invoice line item. */
export interface InvoiceLineItem {
  name: string;
  quantityKg: number;
  unitPrice: number;
  lineTotal: number;
}

/** The data required to render an invoice. */
export interface InvoiceData {
  invoiceNo: string;
  date: Date;
  items: InvoiceLineItem[];
  total: number;
}

/** Formats a number as an INR amount, e.g. `₹1,234.50`. */
function formatINR(amount: number): string {
  return `\u20B9${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Builds a PDF invoice and returns the `PDFDocument` (a readable stream). The
 * caller pipes it to a destination and the document is finalized here via
 * `doc.end()`, so consumers only need to pipe and listen for completion.
 */
export function generateInvoicePdf(data: InvoiceData): PDFKit.PDFDocument {
  const doc = new PDFDocument({ size: "A4", margin: 50 });

  // --- Shop header --------------------------------------------------------
  doc.fontSize(20).text(SHOP_NAME, { align: "left" });
  doc.fontSize(10).fillColor("#666666").text(SHOP_TAGLINE);
  doc.moveDown();

  // --- Invoice meta -------------------------------------------------------
  doc.fillColor("#000000").fontSize(16).text("Invoice", { align: "right" });
  doc
    .fontSize(10)
    .text(`Invoice No: ${data.invoiceNo}`, { align: "right" })
    .text(`Date: ${data.date.toLocaleString("en-IN")}`, { align: "right" });
  doc.moveDown(1.5);

  // --- Table header -------------------------------------------------------
  const tableTop = doc.y;
  const cols = { name: 50, qty: 280, unit: 360, total: 460 };

  doc.fontSize(11).fillColor("#000000");
  doc.text("Item", cols.name, tableTop);
  doc.text("Qty (kg)", cols.qty, tableTop);
  doc.text("Unit Price", cols.unit, tableTop);
  doc.text("Line Total", cols.total, tableTop);

  doc
    .moveTo(cols.name, tableTop + 15)
    .lineTo(545, tableTop + 15)
    .strokeColor("#cccccc")
    .stroke();

  // --- Line items ---------------------------------------------------------
  let rowY = tableTop + 25;
  doc.fontSize(10);
  for (const item of data.items) {
    doc.fillColor("#000000");
    doc.text(item.name, cols.name, rowY, { width: cols.qty - cols.name - 10 });
    doc.text(item.quantityKg.toString(), cols.qty, rowY);
    doc.text(formatINR(item.unitPrice), cols.unit, rowY);
    doc.text(formatINR(item.lineTotal), cols.total, rowY);
    rowY += 20;
  }

  // --- Grand total --------------------------------------------------------
  doc
    .moveTo(cols.name, rowY + 5)
    .lineTo(545, rowY + 5)
    .strokeColor("#cccccc")
    .stroke();

  doc
    .fontSize(12)
    .fillColor("#000000")
    .text("Grand Total", cols.unit, rowY + 15)
    .text(formatINR(data.total), cols.total, rowY + 15);

  doc.end();
  return doc;
}
