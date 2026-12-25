import "server-only";
import path from "node:path";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { BRAND_COLORS } from "@/lib/branding/constants";
import { formatDateTime } from "@/lib/format";

export type ExportFormat = "xlsx" | "pdf";

export function parseExportFormat(value: string | null): ExportFormat | null {
  return value === "xlsx" || value === "pdf" ? value : null;
}

export interface ExportColumn {
  key: string;
  header: string;
  /** Relative width: characters in the spreadsheet, proportional share in the PDF. */
  width: number;
}

export type ExportCell = string | number | null;

export interface ExportTable {
  title: string;
  subtitle: string;
  sheetName: string;
  columns: ExportColumn[];
  rows: Record<string, ExportCell>[];
}

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
const FONTS = {
  body: path.join(FONT_DIR, "barlow-latin-400-normal.woff"),
  bold: path.join(FONT_DIR, "barlow-latin-600-normal.woff"),
  display: path.join(FONT_DIR, "barlow-condensed-latin-700-normal.woff"),
};

function argb(hex: string): string {
  return `FF${hex.replace("#", "").toUpperCase()}`;
}

/** Spreadsheet with a frozen, branded header row. Cells are written as plain values, never formulas. */
export async function tableToXlsx(table: ExportTable): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(table.sheetName.slice(0, 31), { views: [{ state: "frozen", ySplit: 3 }] });

  sheet.mergeCells(1, 1, 1, table.columns.length);
  sheet.getCell(1, 1).value = table.title;
  sheet.getCell(1, 1).font = { bold: true, size: 14, color: { argb: argb(BRAND_COLORS.deepGreen) } };
  sheet.mergeCells(2, 1, 2, table.columns.length);
  sheet.getCell(2, 1).value = table.subtitle;
  sheet.getCell(2, 1).font = { italic: true, size: 10, color: { argb: "FF555555" } };

  const header = sheet.getRow(3);
  table.columns.forEach((column, index) => {
    const cell = header.getCell(index + 1);
    cell.value = column.header;
    cell.font = { bold: true, color: { argb: argb(BRAND_COLORS.cream) } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(BRAND_COLORS.forest) } };
    sheet.getColumn(index + 1).width = column.width;
  });

  for (const row of table.rows) sheet.addRow(table.columns.map((column) => row[column.key] ?? ""));
  if (table.rows.length > 0) sheet.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3 + table.rows.length, column: table.columns.length } };

  const data = await workbook.xlsx.writeBuffer();
  return Buffer.from(data as ArrayBuffer);
}

/** Landscape A4 table with the header repeated on every page and page numbers in the footer. */
export function tableToPdf(table: ExportTable): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 36, bufferPages: true, font: FONTS.body, info: { Title: table.title } });
    doc.registerFont("body", FONTS.body);
    doc.registerFont("bold", FONTS.bold);
    doc.registerFont("display", FONTS.display);

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = doc.page.margins.left;
    const usable = doc.page.width - left - doc.page.margins.right;
    const totalWeight = table.columns.reduce((sum, column) => sum + column.width, 0);
    const widths = table.columns.map((column) => (column.width / totalWeight) * usable);
    const padding = 4;
    const bottomLimit = () => doc.page.height - doc.page.margins.bottom - 18;

    const drawHeader = () => {
      const height = 18;
      doc.rect(left, doc.y, usable, height).fill(BRAND_COLORS.forest);
      let x = left;
      doc.font("bold").fontSize(8).fillColor(BRAND_COLORS.cream);
      table.columns.forEach((column, index) => {
        doc.text(column.header.toUpperCase(), x + padding, doc.y + 5, { width: widths[index]! - padding * 2, lineBreak: false, ellipsis: true });
        x += widths[index]!;
      });
      doc.y += height - 5;
    };

    doc.font("display").fontSize(18).fillColor(BRAND_COLORS.deepGreen).text(table.title, left, doc.y);
    doc.font("body").fontSize(9).fillColor("#555555").text(table.subtitle);
    doc.moveDown(0.6);
    drawHeader();

    doc.font("body").fontSize(8.5);
    table.rows.forEach((row, rowIndex) => {
      const values = table.columns.map((column) => String(row[column.key] ?? ""));
      const height =
        Math.max(...values.map((value, index) => doc.heightOfString(value || " ", { width: widths[index]! - padding * 2 }))) + padding * 2;
      if (doc.y + height > bottomLimit()) {
        doc.addPage();
        drawHeader();
        doc.font("body").fontSize(8.5);
      }
      const top = doc.y;
      if (rowIndex % 2 === 1) doc.rect(left, top, usable, height).fill(BRAND_COLORS.cream);
      let x = left;
      doc.fillColor(BRAND_COLORS.charcoal);
      values.forEach((value, index) => {
        doc.text(value, x + padding, top + padding, { width: widths[index]! - padding * 2 });
        x += widths[index]!;
      });
      doc.y = top + height;
    });

    if (table.rows.length === 0) doc.moveDown().font("body").fontSize(10).fillColor("#555555").text("No records match the selected filters.", left);

    const range = doc.bufferedPageRange();
    const generated = `Generated ${formatDateTime(new Date())}`;
    for (let index = range.start; index < range.start + range.count; index += 1) {
      doc.switchToPage(index);
      const bottomMargin = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc
        .font("body")
        .fontSize(7.5)
        .fillColor("#777777")
        .text(`${generated} · Confidential: for tournament administration only · Page ${index + 1} of ${range.count}`, left, doc.page.height - 26, {
          width: usable,
          align: "center",
          lineBreak: false,
        });
      doc.page.margins.bottom = bottomMargin;
    }
    doc.end();
  });
}

export async function renderTable(table: ExportTable, format: ExportFormat): Promise<Buffer> {
  return format === "xlsx" ? tableToXlsx(table) : tableToPdf(table);
}

const CONTENT_TYPE: Record<ExportFormat, string> = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pdf: "application/pdf",
};

/** Download response for an export. Never cached: exports contain personal data. */
export function exportResponse(body: Buffer, format: ExportFormat, fileBase: string): Response {
  const safeBase = fileBase.replace(/[^a-z0-9-]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "export";
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": CONTENT_TYPE[format],
      "Content-Length": String(body.length),
      "Content-Disposition": `attachment; filename="${safeBase}.${format}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
