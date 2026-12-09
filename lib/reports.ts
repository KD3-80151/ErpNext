import "server-only";
import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, invoiceLines, invoices, items, payments } from "@/db/schema";

const n = (v: unknown) => Number(v ?? 0);
const activeInvoice = (shopId: string) =>
  and(eq(invoices.shopId, shopId), eq(invoices.type, "tax_invoice"), eq(invoices.status, "final"));

/** Sales on active tax invoices for each of the 7 days ending on `day` (oldest first). */
export async function last7Days(shopId: string, day: string) {
  const start = new Date(`${day}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 6);
  const from = start.toISOString().slice(0, 10);
  const rows = await db
    .select({ date: invoices.date, total: sql<string>`sum(${invoices.totalPaise})`, bills: sql<string>`count(*)` })
    .from(invoices)
    .where(and(activeInvoice(shopId), gte(invoices.date, from), lte(invoices.date, day)))
    .groupBy(invoices.date);
  const byDate = new Map(rows.map((r) => [r.date, r]));
  const fmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setUTCDate(start.getUTCDate() + i);
    const date = d.toISOString().slice(0, 10);
    const r = byDate.get(date);
    return { date, label: i === 6 ? "Today" : fmt.format(d), salesPaise: n(r?.total), bills: n(r?.bills) };
  });
}

/** A category is "low" when it has had stock before and 2 or fewer pieces are left. */
export const LOW_STOCK_LEVEL = 2;

/** Figures for the dashboard, for one day ("YYYY-MM-DD", IST). */
export async function dashboardStats(shopId: string, day: string) {
  const [[sales], received, [sold], [due], lowStock, recent] = await Promise.all([
    db
      .select({ total: sql<string>`coalesce(sum(${invoices.totalPaise}), 0)`, bills: sql<string>`count(*)` })
      .from(invoices)
      .where(and(activeInvoice(shopId), eq(invoices.date, day))),
    // Money received today, including payments on older bills; not on cancelled bills.
    db
      .select({ mode: payments.mode, total: sql<string>`sum(${payments.amountPaise})` })
      .from(payments)
      .innerJoin(invoices, eq(invoices.id, payments.invoiceId))
      .where(and(eq(payments.shopId, shopId), eq(payments.date, day), eq(invoices.status, "final")))
      .groupBy(payments.mode),
    db
      .select({ pieces: sql<string>`count(${invoiceLines.id})` })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .where(and(activeInvoice(shopId), eq(invoices.date, day))),
    db
      .select({ total: sql<string>`coalesce(sum(${invoices.balancePaise}), 0)`, bills: sql<string>`count(*) filter (where ${invoices.balancePaise} > 0)` })
      .from(invoices)
      .where(activeInvoice(shopId)),
    db
      .select({
        name: categories.name,
        inStock: sql<string>`count(*) filter (where ${items.status} = 'in_stock')`,
      })
      .from(categories)
      .innerJoin(items, eq(items.categoryId, categories.id))
      .where(eq(categories.shopId, shopId))
      .groupBy(categories.id, categories.name)
      .having(sql`count(*) filter (where ${items.status} = 'in_stock') <= ${LOW_STOCK_LEVEL}`)
      .orderBy(sql`2`, asc(categories.name)),
    db
      .select({
        id: invoices.id,
        type: invoices.type,
        invoiceNo: invoices.invoiceNo,
        customerName: invoices.customerName,
        totalPaise: invoices.totalPaise,
        status: invoices.status,
      })
      .from(invoices)
      .where(eq(invoices.shopId, shopId))
      .orderBy(desc(invoices.createdAt))
      .limit(5),
  ]);

  const byMode = Object.fromEntries(received.map((r) => [r.mode, n(r.total)])) as Record<string, number>;
  return {
    salesPaise: n(sales.total),
    bills: n(sales.bills),
    receivedPaise: received.reduce((s, r) => s + n(r.total), 0),
    byMode,
    piecesSold: n(sold.pieces),
    outstandingPaise: n(due.total),
    billsWithDue: n(due.bills),
    lowStock: lowStock.map((r) => ({ name: r.name, inStock: n(r.inStock) })),
    recent,
  };
}

/** Tax invoices in a date range, oldest first (cancelled ones included and marked). */
export async function salesRegister(shopId: string, from: string, to: string) {
  return db
    .select({
      id: invoices.id,
      date: invoices.date,
      invoiceNo: invoices.invoiceNo,
      customerName: invoices.customerName,
      customerPhone: invoices.customerPhone,
      customerState: invoices.customerState,
      taxablePaise: invoices.taxablePaise,
      cgstPaise: invoices.cgstPaise,
      sgstPaise: invoices.sgstPaise,
      igstPaise: invoices.igstPaise,
      invoiceTotalPaise: invoices.invoiceTotalPaise,
      oldGoldPaise: invoices.oldGoldPaise,
      totalPaise: invoices.totalPaise,
      paidPaise: invoices.paidPaise,
      balancePaise: invoices.balancePaise,
      status: invoices.status,
    })
    .from(invoices)
    .where(and(eq(invoices.shopId, shopId), eq(invoices.type, "tax_invoice"), gte(invoices.date, from), lte(invoices.date, to)))
    .orderBy(asc(invoices.date), asc(invoices.seq));
}

/** GST totals by month for GSTR-1 / GSTR-3B (active tax invoices only). */
export async function gstSummary(shopId: string, from: string, to: string) {
  const month = sql<string>`to_char(${invoices.date}, 'YYYY-MM')`;
  const rows = await db
    .select({
      month,
      bills: sql<string>`count(*)`,
      taxable: sql<string>`sum(${invoices.taxablePaise})`,
      cgst: sql<string>`sum(${invoices.cgstPaise})`,
      sgst: sql<string>`sum(${invoices.sgstPaise})`,
      igst: sql<string>`sum(${invoices.igstPaise})`,
      value: sql<string>`sum(${invoices.invoiceTotalPaise})`,
    })
    .from(invoices)
    .where(and(activeInvoice(shopId), gte(invoices.date, from), lte(invoices.date, to)))
    .groupBy(month)
    .orderBy(month);
  return rows.map((r) => ({
    month: r.month,
    bills: n(r.bills),
    taxablePaise: n(r.taxable),
    cgstPaise: n(r.cgst),
    sgstPaise: n(r.sgst),
    igstPaise: n(r.igst),
    gstPaise: n(r.cgst) + n(r.sgst) + n(r.igst),
    valuePaise: n(r.value),
  }));
}

/** Valid "YYYY-MM-DD" range; defaults to this month up to today. */
export function reportRange(from: string | undefined, to: string | undefined, today: string) {
  const ok = (v?: string) => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v));
  const f = ok(from) ? from! : `${today.slice(0, 8)}01`;
  const t = ok(to) ? to! : today;
  return f <= t ? { from: f, to: t } : { from: t, to: f };
}
