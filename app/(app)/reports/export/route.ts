import { getSession } from "@/lib/auth";
import { formatDate, todayIST } from "@/lib/date";
import { gstSummary, reportRange, salesRegister } from "@/lib/reports";

/** Amounts as plain rupees with 2 decimals, so Excel can add them up. */
const rs = (paise: number) => (paise / 100).toFixed(2);

function csvCell(v: string | number | null): string {
  const s = v === null ? "" : String(v);
  // Quote everything; stop a spreadsheet from treating text as a formula.
  const safe = /^[=+\-@]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** GET /reports/export?kind=sales|gst&from=YYYY-MM-DD&to=YYYY-MM-DD → CSV that opens in Excel. */
export async function GET(req: Request) {
  const { profile } = await getSession();
  if (!profile) return new Response("Not allowed", { status: 403 });
  const url = new URL(req.url);
  const { from, to } = reportRange(url.searchParams.get("from") ?? undefined, url.searchParams.get("to") ?? undefined, todayIST());
  const kind = url.searchParams.get("kind") === "gst" ? "gst" : "sales";

  let rows: (string | number | null)[][];
  if (kind === "gst") {
    const data = await gstSummary(profile.shopId, from, to);
    rows = [
      ["Month", "Bills", "Taxable value", "CGST", "SGST", "IGST", "Total GST", "Invoice value"],
      ...data.map((g) => [g.month, g.bills, rs(g.taxablePaise), rs(g.cgstPaise), rs(g.sgstPaise), rs(g.igstPaise), rs(g.gstPaise), rs(g.valuePaise)]),
    ];
  } else {
    const data = await salesRegister(profile.shopId, from, to);
    rows = [
      ["Date", "Bill no.", "Status", "Customer", "Mobile", "State", "Taxable value", "CGST", "SGST", "IGST", "Invoice total", "Old gold", "Net payable", "Paid", "Balance due"],
      ...data.map((r) => [
        formatDate(r.date),
        r.invoiceNo,
        r.status === "cancelled" ? "Cancelled" : "Active",
        r.customerName ?? "Walk-in",
        r.customerPhone,
        r.customerState,
        rs(r.taxablePaise),
        rs(r.cgstPaise),
        rs(r.sgstPaise),
        rs(r.igstPaise),
        rs(r.invoiceTotalPaise),
        rs(r.oldGoldPaise),
        rs(r.totalPaise),
        rs(r.paidPaise),
        rs(r.balancePaise),
      ]),
    ];
  }

  // The BOM makes Excel read ₹ and Indian names correctly.
  const csv = "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${kind === "gst" ? "gst-summary" : "sales-register"}-${from}-to-${to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
