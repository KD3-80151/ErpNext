import { getSession } from "@/lib/auth";
import { formatDate, todayIST } from "@/lib/date";
import { getRatesForDate } from "@/lib/rates";
import { gstSummary, reportRange, salesRegister } from "@/lib/reports";
import { cashBook, outstandingReport, profitReport, stockReport } from "@/lib/reports-extra";
import { workbook, type Sheet } from "@/lib/xlsx";

const KINDS = ["sales", "gst", "stock", "profit", "cashbook", "outstanding"] as const;
type Kind = (typeof KINDS)[number];

async function sheetFor(kind: Kind, shopId: string, from: string, to: string): Promise<Sheet> {
  const range = `${formatDate(from)} to ${formatDate(to)}`;
  switch (kind) {
    case "gst": {
      const data = await gstSummary(shopId, from, to);
      return {
        name: "GST summary",
        title: `GST summary, ${range}`,
        columns: [
          { header: "Month", key: "month" },
          { header: "Bills", key: "bills", type: "number" },
          { header: "Taxable value", key: "taxablePaise", type: "money", width: 16 },
          { header: "CGST", key: "cgstPaise", type: "money", width: 14 },
          { header: "SGST", key: "sgstPaise", type: "money", width: 14 },
          { header: "IGST", key: "igstPaise", type: "money", width: 14 },
          { header: "Total GST", key: "gstPaise", type: "money", width: 14 },
          { header: "Invoice value", key: "valuePaise", type: "money", width: 16 },
        ],
        rows: data,
      };
    }
    case "stock": {
      const data = await stockReport(shopId, await getRatesForDate(shopId, todayIST()));
      return {
        name: "Stock",
        title: `Stock in hand, valued at rates of ${formatDate(todayIST())}`,
        columns: [
          { header: "Category", key: "category", width: 16 },
          { header: "Metal", key: "metal" },
          { header: "Purity", key: "purity" },
          { header: "Pieces", key: "pieces", type: "number" },
          { header: "Net wt (g)", key: "netWt", type: "weight" },
          { header: "Metal value today", key: "metalValuePaise", type: "money", width: 18 },
          { header: "Selling value (before GST)", key: "sellingValuePaise", type: "money", width: 22 },
          { header: "Purchase cost", key: "costPaise", type: "money", width: 16 },
          { header: "Pieces without cost", key: "piecesWithoutCost", type: "number", width: 18 },
        ],
        rows: data.groups,
        totals: data.totals,
      };
    }
    case "profit": {
      const data = await profitReport(shopId, from, to);
      return {
        name: "Item profit",
        title: `Item-wise profit, ${range} (sale value before GST, after discount)`,
        columns: [
          { header: "Date", key: "date" },
          { header: "Bill no.", key: "invoiceNo", width: 18 },
          { header: "Tag", key: "tagNo" },
          { header: "Item", key: "description", width: 28 },
          { header: "Sale value", key: "salePaise", type: "money", width: 14 },
          { header: "Purchase cost", key: "costPaise", type: "money", width: 14 },
          { header: "Profit", key: "profitPaise", type: "money", width: 14 },
        ],
        rows: data.rows.map((r) => ({ ...r, date: formatDate(r.date) })),
        totals: { salePaise: data.totals.salePaise, costPaise: data.totals.costPaise, profitPaise: data.totals.profitPaise },
      };
    }
    case "cashbook": {
      const data = await cashBook(shopId, from, to);
      return {
        name: "Cash book",
        title: `Cash book, ${range}`,
        columns: [
          { header: "Date", key: "date" },
          { header: "In / out", key: "kind" },
          { header: "Mode", key: "mode" },
          { header: "Bill / expense", key: "what", width: 22 },
          { header: "Details", key: "detail", width: 28 },
          { header: "Money in", key: "in", type: "money", width: 14 },
          { header: "Money out", key: "out", type: "money", width: 14 },
        ],
        rows: data.entries.map((e) => ({
          ...e,
          date: formatDate(e.date),
          kind: e.kind === "in" ? "In" : "Out",
          mode: e.mode.toUpperCase(),
          in: e.kind === "in" ? e.amountPaise : null,
          out: e.kind === "out" ? e.amountPaise : null,
        })),
        totals: { in: data.totalIn, out: data.totalOut },
      };
    }
    case "outstanding": {
      const data = await outstandingReport(shopId);
      return {
        name: "Outstanding",
        title: `Customer outstanding as on ${formatDate(todayIST())}`,
        columns: [
          { header: "Customer", key: "name", width: 24 },
          { header: "Mobile", key: "phone", width: 14 },
          { header: "Unpaid bills", key: "bills", type: "number" },
          { header: "Oldest bill", key: "oldest" },
          { header: "Amount due", key: "duePaise", type: "money", width: 16 },
        ],
        rows: data.rows.map((r) => ({ ...r, oldest: formatDate(r.oldest) })),
        totals: { duePaise: data.totalPaise },
      };
    }
    default: {
      const data = await salesRegister(shopId, from, to);
      return {
        name: "Sales register",
        title: `Sales register, ${range}`,
        columns: [
          { header: "Date", key: "date" },
          { header: "Bill no.", key: "invoiceNo", width: 18 },
          { header: "Status", key: "status" },
          { header: "Customer", key: "customerName", width: 22 },
          { header: "Mobile", key: "customerPhone", width: 14 },
          { header: "State", key: "customerState", width: 14 },
          { header: "Taxable value", key: "taxablePaise", type: "money", width: 16 },
          { header: "CGST", key: "cgstPaise", type: "money" },
          { header: "SGST", key: "sgstPaise", type: "money" },
          { header: "IGST", key: "igstPaise", type: "money" },
          { header: "Invoice total", key: "invoiceTotalPaise", type: "money", width: 16 },
          { header: "Old gold", key: "oldGoldPaise", type: "money" },
          { header: "Net payable", key: "totalPaise", type: "money", width: 16 },
          { header: "Paid", key: "paidPaise", type: "money" },
          { header: "Balance due", key: "balancePaise", type: "money", width: 14 },
        ],
        rows: data.map((r) => ({
          ...r,
          date: formatDate(r.date),
          status: r.status === "cancelled" ? "Cancelled" : "Active",
          customerName: r.customerName ?? "Walk-in",
        })),
      };
    }
  }
}

/** GET /reports/export?kind=sales|gst|stock|profit|cashbook|outstanding&from&to → Excel file (owner only). */
export async function GET(req: Request) {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return new Response("Not allowed", { status: 403 });
  if (profile.role !== "owner") return new Response("Only the owner can download reports.", { status: 403 });
  const url = new URL(req.url);
  const { from, to } = reportRange(url.searchParams.get("from") ?? undefined, url.searchParams.get("to") ?? undefined, todayIST());
  const raw = url.searchParams.get("kind");
  const kind: Kind = (KINDS as readonly string[]).includes(raw ?? "") ? (raw as Kind) : "sales";

  const sheet = await sheetFor(kind, profile.shopId, from, to);
  const file = await workbook([sheet], shop.name);
  const dated = kind === "stock" || kind === "outstanding" ? todayIST() : `${from}-to-${to}`;
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${sheet.name.toLowerCase().replace(/\s+/g, "-")}-${dated}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
