import "server-only";
import { and, asc, desc, eq, gte, isNotNull, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, customers, expenses, invoiceLines, invoices, items, payments } from "@/db/schema";
import { metalValue, priceLine } from "@/lib/calc/pricing";
import { mulDivRound } from "@/lib/calc/int";
import { rateFor, rateUnitMg } from "@/lib/purity";
import { gramsToMg, mgToGrams } from "@/lib/weight";

const n = (v: unknown) => Number(v ?? 0);

// ---------- Stock report

export type StockGroup = {
  category: string;
  metal: string;
  purity: string;
  pieces: number;
  netWt: string;
  /** Net weight × today's rate. Null when today's rate for this purity is not set. */
  metalValuePaise: number | null;
  /** Metal value + making + stone + other (before GST): what the stock would sell for today. */
  sellingValuePaise: number | null;
  /** Sum of purchase costs entered (owner only). */
  costPaise: number;
  piecesWithoutCost: number;
};

/** Items in stock grouped by category, metal and purity, valued at today's rates. */
export async function stockReport(shopId: string, rates: Record<string, number>) {
  const rows = await db
    .select({ item: items, category: categories.name })
    .from(items)
    .innerJoin(categories, eq(categories.id, items.categoryId))
    .where(and(eq(items.shopId, shopId), eq(items.status, "in_stock")))
    .orderBy(asc(categories.name), asc(items.metal), asc(items.purity));

  const groups = new Map<string, StockGroup & { mg: number }>();
  for (const { item, category } of rows) {
    const key = `${category}|${item.metal}|${item.purity}`;
    const g =
      groups.get(key) ??
      ({ category, metal: item.metal, purity: item.purity, pieces: 0, mg: 0, netWt: "0", metalValuePaise: 0, sellingValuePaise: 0, costPaise: 0, piecesWithoutCost: 0 } as StockGroup & { mg: number });
    const mg = gramsToMg(item.netWt) ?? 0;
    const rate = rateFor(rates, item.metal, item.purity);
    g.pieces++;
    g.mg += mg;
    if (rate === undefined) {
      g.metalValuePaise = null;
      g.sellingValuePaise = null;
    } else if (g.metalValuePaise !== null && g.sellingValuePaise !== null) {
      const unit = rateUnitMg(item.metal);
      g.metalValuePaise += metalValue(mg, rate, unit);
      g.sellingValuePaise += priceLine({
        netWtMg: mg,
        ratePerGramPaise: rate,
        rateUnitMg: unit,
        makingType: item.makingType,
        makingValue: item.makingValue,
        stonePaise: item.stoneChargesPaise,
        otherPaise: item.otherChargesPaise,
      }).lineTotalPaise;
    }
    if (item.purchaseCostPaise === null) g.piecesWithoutCost++;
    else g.costPaise += item.purchaseCostPaise;
    groups.set(key, g);
  }
  const list = [...groups.values()].map(({ mg, ...g }) => ({ ...g, netWt: mgToGrams(mg) }));
  const sum = (f: (g: StockGroup) => number | null) => list.reduce((s, g) => s + (f(g) ?? 0), 0);
  return {
    groups: list,
    totals: {
      pieces: sum((g) => g.pieces),
      metalValuePaise: sum((g) => g.metalValuePaise),
      sellingValuePaise: sum((g) => g.sellingValuePaise),
      costPaise: sum((g) => g.costPaise),
      groupsWithoutRate: list.filter((g) => g.metalValuePaise === null).length,
    },
  };
}

// ---------- Item-wise profit

export type ProfitRow = {
  date: string;
  invoiceId: string;
  invoiceNo: string;
  tagNo: string | null;
  description: string;
  /** Line total less its share of the bill discount, before GST. */
  salePaise: number;
  costPaise: number | null;
  profitPaise: number | null;
};

/** Stock items sold on active tax invoices in the dates, with sale value vs purchase cost. */
export async function profitReport(shopId: string, from: string, to: string) {
  const rows = await db
    .select({
      date: invoices.date,
      invoiceId: invoices.id,
      invoiceNo: invoices.invoiceNo,
      subtotal: invoices.subtotalPaise,
      discount: invoices.discountPaise,
      tagNo: invoiceLines.tagNo,
      description: invoiceLines.description,
      lineTotal: invoiceLines.lineTotalPaise,
      cost: items.purchaseCostPaise,
    })
    .from(invoiceLines)
    .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
    .innerJoin(items, eq(items.id, invoiceLines.itemId))
    .where(
      and(
        eq(invoices.shopId, shopId),
        eq(invoices.type, "tax_invoice"),
        eq(invoices.status, "final"),
        gte(invoices.date, from),
        lte(invoices.date, to),
        isNotNull(invoiceLines.itemId),
      ),
    )
    .orderBy(asc(invoices.date), asc(invoices.seq), asc(invoiceLines.sort));

  const list: ProfitRow[] = rows.map((r) => {
    const share = r.subtotal > 0 ? mulDivRound(r.discount, r.lineTotal, r.subtotal) : 0;
    const sale = r.lineTotal - share;
    return {
      date: r.date,
      invoiceId: r.invoiceId,
      invoiceNo: r.invoiceNo,
      tagNo: r.tagNo,
      description: r.description,
      salePaise: sale,
      costPaise: r.cost,
      profitPaise: r.cost === null ? null : sale - r.cost,
    };
  });
  const withCost = list.filter((r) => r.costPaise !== null);
  return {
    rows: list,
    totals: {
      salePaise: list.reduce((s, r) => s + r.salePaise, 0),
      costedSalePaise: withCost.reduce((s, r) => s + r.salePaise, 0),
      costPaise: withCost.reduce((s, r) => s + (r.costPaise ?? 0), 0),
      profitPaise: withCost.reduce((s, r) => s + (r.profitPaise ?? 0), 0),
      withoutCost: list.length - withCost.length,
    },
  };
}

// ---------- Cash book

export const EXPENSE_CATEGORIES = [
  "Rent",
  "Salary",
  "Electricity",
  "Karigar / repairs",
  "Hallmarking",
  "Transport",
  "Tea & refreshments",
  "Purchase (old gold / stock)",
  "Other",
] as const;

export type CashEntry = {
  id: string;
  date: string;
  kind: "in" | "out";
  mode: string;
  amountPaise: number;
  /** Bill number for money in, category for money out. */
  what: string;
  detail: string | null;
  invoiceId: string | null;
};

/** Money received on bills (not cancelled ones) and expenses paid, in the dates. */
export async function cashBook(shopId: string, from: string, to: string) {
  const [ins, outs] = await Promise.all([
    db
      .select({
        id: payments.id,
        date: payments.date,
        mode: payments.mode,
        amount: payments.amountPaise,
        invoiceId: invoices.id,
        invoiceNo: invoices.invoiceNo,
        customer: invoices.customerName,
        reference: payments.reference,
      })
      .from(payments)
      .innerJoin(invoices, eq(invoices.id, payments.invoiceId))
      .where(and(eq(payments.shopId, shopId), eq(invoices.status, "final"), gte(payments.date, from), lte(payments.date, to)))
      .orderBy(asc(payments.date), asc(payments.createdAt)),
    db
      .select()
      .from(expenses)
      .where(and(eq(expenses.shopId, shopId), gte(expenses.date, from), lte(expenses.date, to)))
      .orderBy(asc(expenses.date), asc(expenses.createdAt)),
  ]);

  const entries: CashEntry[] = [
    ...ins.map((p) => ({
      id: p.id,
      date: p.date,
      kind: "in" as const,
      mode: p.mode,
      amountPaise: p.amount,
      what: p.invoiceNo,
      detail: [p.customer ?? "Walk-in", p.reference].filter(Boolean).join(" · "),
      invoiceId: p.invoiceId,
    })),
    ...outs.map((e) => ({
      id: e.id,
      date: e.date,
      kind: "out" as const,
      mode: e.mode,
      amountPaise: e.amountPaise,
      what: e.category,
      detail: e.note,
      invoiceId: null,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date) || (a.kind === b.kind ? 0 : a.kind === "in" ? -1 : 1));

  const byMode: Record<string, { in: number; out: number }> = {};
  for (const e of entries) {
    byMode[e.mode] ??= { in: 0, out: 0 };
    byMode[e.mode][e.kind] += e.amountPaise;
  }
  const totalIn = entries.filter((e) => e.kind === "in").reduce((s, e) => s + e.amountPaise, 0);
  const totalOut = entries.filter((e) => e.kind === "out").reduce((s, e) => s + e.amountPaise, 0);
  return { entries, byMode, totalIn, totalOut, net: totalIn - totalOut };
}

// ---------- Customer outstanding

/** Customers who still owe money on active tax invoices, biggest first. */
export async function outstandingReport(shopId: string) {
  const rows = await db
    .select({
      customerId: customers.id,
      name: customers.name,
      phone: customers.phone,
      bills: sql<string>`count(*)`,
      due: sql<string>`sum(${invoices.balancePaise})`,
      oldest: sql<string>`min(${invoices.date})`,
    })
    .from(invoices)
    .innerJoin(customers, eq(customers.id, invoices.customerId))
    .where(
      and(eq(invoices.shopId, shopId), eq(invoices.type, "tax_invoice"), eq(invoices.status, "final"), sql`${invoices.balancePaise} > 0`),
    )
    .groupBy(customers.id, customers.name, customers.phone)
    .orderBy(desc(sql`sum(${invoices.balancePaise})`));
  const list = rows.map((r) => ({ ...r, bills: n(r.bills), duePaise: n(r.due) }));
  return { rows: list, totalPaise: list.reduce((s, r) => s + r.duePaise, 0) };
}
