import "server-only";
import ExcelJS from "exceljs";

export type Col = { header: string; key: string; width?: number; type?: "text" | "money" | "number" | "weight" };
export type Sheet = { name: string; title: string; columns: Col[]; rows: Record<string, unknown>[]; totals?: Record<string, unknown> };

// ₹ with Indian grouping (1,00,000.00).
const MONEY = '[>=10000000]"₹"##\\,##\\,##\\,##0.00;[>=100000]"₹"##\\,##\\,##0.00;"₹"#,##0.00';

/** Builds an .xlsx workbook. Money values are given in paise and written as rupees. */
export async function workbook(sheets: Sheet[], shopName: string): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Jewellery ERP";
  wb.created = new Date();
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name.slice(0, 31), { views: [{ state: "frozen", ySplit: 3 }] });
    ws.getCell("A1").value = `${shopName} · ${s.title}`;
    ws.getCell("A1").font = { bold: true, size: 13, color: { argb: "FF7A1F2B" } };
    const header = ws.getRow(3);
    s.columns.forEach((c, i) => {
      const cell = header.getCell(i + 1);
      cell.value = c.header;
      cell.font = { bold: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF6EFE6" } };
      ws.getColumn(i + 1).width = c.width ?? Math.max(12, c.header.length + 2);
      if (c.type === "money") ws.getColumn(i + 1).numFmt = MONEY;
      if (c.type === "weight") ws.getColumn(i + 1).numFmt = "0.000";
    });
    const value = (c: Col, v: unknown) =>
      v === null || v === undefined ? null : c.type === "money" ? Number(v) / 100 : c.type === "number" || c.type === "weight" ? Number(v) : String(v);
    for (const r of s.rows) ws.addRow(s.columns.map((c) => value(c, r[c.key])));
    if (s.totals) {
      const row = ws.addRow(s.columns.map((c, i) => (i === 0 ? "Total" : value(c, s.totals![c.key]))));
      row.font = { bold: true };
    }
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
