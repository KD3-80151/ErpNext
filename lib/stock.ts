import "server-only";
import { and, asc, count, desc, eq, gte, ilike, lte, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, itemImages, items } from "@/db/schema";
import { gramsToMg, mgToGrams } from "@/lib/weight";

export const PAGE_SIZE = 50;

/** The photo to show for an item: the edited one (Photos page) if there is one, else the original. */
export const mainPhoto = sql<string | null>`coalesce(${itemImages.processedUrl}, ${itemImages.originalUrl})`;

export type StockFilters = {
  q?: string;
  status?: string;
  category?: string;
  metal?: string;
  purity?: string;
  minWt?: string;
  maxWt?: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v);

function conditions(shopId: string, f: StockFilters): SQL[] {
  // Every query is scoped to the shop; filter values from the URL are checked first.
  const where: SQL[] = [eq(items.shopId, shopId)];

  const q = f.q?.trim();
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
    where.push(
      or(ilike(items.tagNo, like), ilike(items.name, like), ilike(items.huid, like), ilike(categories.name, like))!,
    );
  }
  const status = f.status ?? "in_stock";
  if (status !== "all" && (items.status.enumValues as string[]).includes(status)) {
    where.push(eq(items.status, status as (typeof items.status.enumValues)[number]));
  }
  if (f.category && isUuid(f.category)) where.push(eq(items.categoryId, f.category));
  if (f.metal && (items.metal.enumValues as string[]).includes(f.metal)) {
    where.push(eq(items.metal, f.metal as (typeof items.metal.enumValues)[number]));
  }
  if (f.purity && f.purity.length <= 6) where.push(eq(items.purity, f.purity));
  const min = f.minWt ? gramsToMg(f.minWt) : null;
  if (min !== null) where.push(gte(items.netWt, mgToGrams(min)));
  const max = f.maxWt ? gramsToMg(f.maxWt) : null;
  if (max !== null) where.push(lte(items.netWt, mgToGrams(max)));

  return where;
}

export async function listItems(shopId: string, filters: StockFilters, page: number) {
  const where = and(...conditions(shopId, filters));

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ item: items, category: categories.name, photo: mainPhoto })
      .from(items)
      .innerJoin(categories, eq(categories.id, items.categoryId))
      .leftJoin(itemImages, and(eq(itemImages.itemId, items.id), eq(itemImages.isPrimary, true)))
      .where(where)
      .orderBy(desc(items.createdAt), desc(items.tagNo))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db
      .select({ total: count() })
      .from(items)
      .innerJoin(categories, eq(categories.id, items.categoryId))
      .where(where),
  ]);

  return { rows, total };
}

/** Pieces and total net weight of items in stock, per metal and purity. */
export async function stockSummary(shopId: string) {
  return db
    .select({
      metal: items.metal,
      purity: items.purity,
      pieces: count(),
      netWt: sql<string>`sum(${items.netWt})`,
    })
    .from(items)
    .where(and(eq(items.shopId, shopId), eq(items.status, "in_stock")))
    .groupBy(items.metal, items.purity)
    .orderBy(asc(items.metal), asc(items.purity));
}

export async function listCategories(shopId: string) {
  return db.select().from(categories).where(eq(categories.shopId, shopId)).orderBy(asc(categories.name));
}

export async function getItem(shopId: string, id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select({ item: items, photo: mainPhoto })
    .from(items)
    .leftJoin(itemImages, and(eq(itemImages.itemId, items.id), eq(itemImages.isPrimary, true)))
    .where(and(eq(items.shopId, shopId), eq(items.id, id)))
    .limit(1);
  return row ?? null;
}
