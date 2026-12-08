import "server-only";
import { and, asc, count, desc, eq, gte, ilike, inArray, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, invoiceLines, invoices, itemImages, items, oldGoldEntries, payments } from "@/db/schema";
import type { BillItemOption } from "@/app/(app)/billing/types";
import { paiseToRupeesInput } from "@/lib/money";
import { isUuid, mainPhoto } from "@/lib/stock";

export const BILLS_PAGE_SIZE = 50;

export type BillFilters = { q?: string; type?: string; from?: string; to?: string };

const isDate = (v?: string) => Boolean(v && /^\d{4}-\d{2}-\d{2}$/.test(v));

export async function listBills(shopId: string, f: BillFilters, page: number) {
  const where: SQL[] = [eq(invoices.shopId, shopId)];
  const q = f.q?.trim();
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    const digits = q.replace(/\D/g, "").slice(-10);
    where.push(
      or(
        ilike(invoices.invoiceNo, like),
        ilike(invoices.customerName, like),
        digits.length >= 3 && /^[\d\s+\-]+$/.test(q) ? ilike(invoices.customerPhone, `%${digits}%`) : undefined,
      )!,
    );
  }
  if (f.type === "tax_invoice" || f.type === "estimate") where.push(eq(invoices.type, f.type));
  if (isDate(f.from)) where.push(gte(invoices.date, f.from!));
  if (isDate(f.to)) where.push(lte(invoices.date, f.to!));
  const cond = and(...where);

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: invoices.id,
        type: invoices.type,
        invoiceNo: invoices.invoiceNo,
        date: invoices.date,
        customerName: invoices.customerName,
        customerPhone: invoices.customerPhone,
        totalPaise: invoices.totalPaise,
        balancePaise: invoices.balancePaise,
        status: invoices.status,
      })
      .from(invoices)
      .where(cond)
      .orderBy(desc(invoices.createdAt))
      .limit(BILLS_PAGE_SIZE)
      .offset((page - 1) * BILLS_PAGE_SIZE),
    db.select({ total: count() }).from(invoices).where(cond),
  ]);
  return { rows, total };
}

export async function getBill(shopId: string, id: string) {
  if (!isUuid(id)) return null;
  const [bill] = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.shopId, shopId), eq(invoices.id, id)))
    .limit(1);
  if (!bill) return null;

  const [lines, oldGold, pays, linked] = await Promise.all([
    db.select().from(invoiceLines).where(eq(invoiceLines.invoiceId, id)).orderBy(asc(invoiceLines.sort)),
    db.select().from(oldGoldEntries).where(eq(oldGoldEntries.invoiceId, id)).orderBy(asc(oldGoldEntries.sort)),
    db.select().from(payments).where(eq(payments.invoiceId, id)).orderBy(asc(payments.createdAt)),
    // For an estimate: the tax invoice made from it. For a tax invoice: the estimate it came from.
    db
      .select({ id: invoices.id, invoiceNo: invoices.invoiceNo, type: invoices.type, status: invoices.status })
      .from(invoices)
      .where(
        and(
          eq(invoices.shopId, shopId),
          bill.estimateId ? eq(invoices.id, bill.estimateId) : eq(invoices.estimateId, id),
        ),
      ),
  ]);
  return { bill, lines, oldGold, payments: pays, linked };
}

const itemSelect = {
  item: items,
  category: categories.name,
  photo: mainPhoto,
};

type ItemRow = { item: typeof items.$inferSelect; category: string; photo: string | null };

export function toBillItemOption({ item, category, photo }: ItemRow): BillItemOption {
  const money = (p: number) => (p ? paiseToRupeesInput(p) : "");
  return {
    id: item.id,
    tagNo: item.tagNo,
    description: item.name ? `${category} – ${item.name}` : category,
    metal: item.metal === "silver" ? "silver" : "gold",
    purity: item.purity,
    huid: item.huid,
    grossWt: item.grossWt,
    netWt: item.netWt,
    makingType: item.makingType,
    // Percent is stored ×100, the same scale as paise, so the same converter works.
    makingValue: money(item.makingValue),
    stone: money(item.stoneChargesPaise),
    other: money(item.otherChargesPaise),
    photo,
  };
}

/** Items that can go on a bill (anything not sold), matching a tag no, name, HUID or category. */
export async function searchBillableItems(shopId: string, query: string, limit = 8, includeSold = false) {
  const q = query.trim();
  if (!q) return [];
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await db
    .select(itemSelect)
    .from(items)
    .innerJoin(categories, eq(categories.id, items.categoryId))
    .leftJoin(itemImages, and(eq(itemImages.itemId, items.id), eq(itemImages.isPrimary, true)))
    .where(
      and(
        eq(items.shopId, shopId),
        includeSold ? undefined : sql`${items.status} <> 'sold'`,
        or(ilike(items.tagNo, like), ilike(items.name, like), ilike(items.huid, like), ilike(categories.name, like)),
      ),
    )
    // Exact tag match first.
    .orderBy(sql`(upper(${items.tagNo}) = upper(${q})) desc`, desc(items.createdAt))
    .limit(limit);
  return rows.map(toBillItemOption);
}

export async function getItemsByIds(shopId: string, ids: string[]) {
  if (ids.length === 0) return [];
  return db
    .select(itemSelect)
    .from(items)
    .innerJoin(categories, eq(categories.id, items.categoryId))
    .leftJoin(itemImages, and(eq(itemImages.itemId, items.id), eq(itemImages.isPrimary, true)))
    .where(and(eq(items.shopId, shopId), inArray(items.id, ids)));
}

/** A customer's bills (newest first) and what they still owe on active tax invoices. */
export async function customerBills(shopId: string, customerId: string) {
  if (!isUuid(customerId)) return { rows: [], outstandingPaise: 0, purchasedPaise: 0 };
  const rows = await db
    .select({
      id: invoices.id,
      type: invoices.type,
      invoiceNo: invoices.invoiceNo,
      date: invoices.date,
      totalPaise: invoices.totalPaise,
      balancePaise: invoices.balancePaise,
      status: invoices.status,
    })
    .from(invoices)
    .where(and(eq(invoices.shopId, shopId), eq(invoices.customerId, customerId)))
    .orderBy(desc(invoices.createdAt))
    .limit(100);
  const active = rows.filter((r) => r.type === "tax_invoice" && r.status === "final");
  return {
    rows,
    outstandingPaise: active.reduce((s, r) => s + r.balancePaise, 0),
    purchasedPaise: active.reduce((s, r) => s + r.totalPaise, 0),
  };
}
