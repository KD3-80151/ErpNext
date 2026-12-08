import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { catalogueItems, catalogues, categories, itemImages, items, shops } from "@/db/schema";
import { computeBill } from "@/lib/calc/bill";
import { todayIST } from "@/lib/date";
import { rupeesToPaise } from "@/lib/money";
import { rateFor, rateUnitMg } from "@/lib/purity";
import { getRatesForDate } from "@/lib/rates";
import { isUuid, mainPhoto } from "@/lib/stock";
import { gramsToMg } from "@/lib/weight";

const BASE62 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
/** 16 random letters/digits for the public link (about 95 bits: cannot be guessed). */
export function newSlug() {
  return [...randomBytes(16)].map((b) => BASE62[b % 62]).join("");
}

const isExpired = (expiresOn: string | null, today = todayIST()) => Boolean(expiresOn && expiresOn < today);

export async function listCatalogues(shopId: string) {
  const rows = await db
    .select({
      id: catalogues.id,
      slug: catalogues.slug,
      title: catalogues.title,
      showPrice: catalogues.showPrice,
      expiresOn: catalogues.expiresOn,
      createdAt: catalogues.createdAt,
      total: count(catalogueItems.itemId),
      inStock: sql<string>`count(*) filter (where ${items.status} = 'in_stock')`,
    })
    .from(catalogues)
    .leftJoin(catalogueItems, eq(catalogueItems.catalogueId, catalogues.id))
    .leftJoin(items, eq(items.id, catalogueItems.itemId))
    .where(eq(catalogues.shopId, shopId))
    .groupBy(catalogues.id)
    .orderBy(desc(catalogues.createdAt));
  const today = todayIST();
  return rows.map((r) => ({ ...r, inStock: Number(r.inStock), expired: isExpired(r.expiresOn, today) }));
}

/** In-stock items for choosing what goes into a catalogue. */
export async function stockForCatalogue(shopId: string) {
  return db
    .select({
      id: items.id,
      tagNo: items.tagNo,
      name: items.name,
      categoryId: items.categoryId,
      category: categories.name,
      metal: items.metal,
      purity: items.purity,
      netWt: items.netWt,
      photo: mainPhoto,
    })
    .from(items)
    .innerJoin(categories, eq(categories.id, items.categoryId))
    .leftJoin(itemImages, and(eq(itemImages.itemId, items.id), eq(itemImages.isPrimary, true)))
    .where(and(eq(items.shopId, shopId), eq(items.status, "in_stock")))
    .orderBy(asc(categories.name), desc(items.createdAt))
    .limit(1000);
}

export type CatalogueEntry = {
  id: string;
  tagNo: string;
  title: string;
  metal: string;
  purity: string;
  netWt: string;
  huid: boolean;
  photo: string | null;
  /** Approximate price today incl. GST, when the catalogue shows prices and today's rate is set. */
  pricePaise: number | null;
};

/** Catalogue content: only items still in stock, in the chosen order, with today's price if wanted. */
async function catalogueEntries(shopId: string, catalogueId: string, showPrice: boolean, gstPercent: string) {
  const rows = await db
    .select({ item: items, category: categories.name, photo: mainPhoto })
    .from(catalogueItems)
    .innerJoin(items, eq(items.id, catalogueItems.itemId))
    .innerJoin(categories, eq(categories.id, items.categoryId))
    .leftJoin(itemImages, and(eq(itemImages.itemId, items.id), eq(itemImages.isPrimary, true)))
    .where(and(eq(catalogueItems.catalogueId, catalogueId), eq(items.shopId, shopId), eq(items.status, "in_stock")))
    .orderBy(asc(catalogueItems.sort));

  const rates = showPrice ? await getRatesForDate(shopId, todayIST()) : {};
  const gstBp = rupeesToPaise(gstPercent) ?? 300;
  return rows.map(({ item, category, photo }): CatalogueEntry => {
    let pricePaise: number | null = null;
    const rate = showPrice ? rateFor(rates, item.metal, item.purity) : undefined;
    if (rate) {
      const bill = computeBill({
        type: "tax_invoice",
        lines: [
          {
            netWtMg: gramsToMg(item.netWt) ?? 0,
            ratePerGramPaise: rate,
            rateUnitMg: rateUnitMg(item.metal),
            makingType: item.makingType,
            makingValue: item.makingValue,
            stonePaise: item.stoneChargesPaise,
            otherPaise: item.otherChargesPaise,
          },
        ],
        discountMode: "before_gst",
        discountPaise: 0,
        oldGold: [],
        gstBp,
        interState: false,
      });
      pricePaise = bill.payablePaise;
    }
    return {
      id: item.id,
      tagNo: item.tagNo,
      title: item.name ? `${category} – ${item.name}` : category,
      metal: item.metal,
      purity: item.purity,
      netWt: item.netWt,
      huid: Boolean(item.huid),
      photo,
      pricePaise,
    };
  });
}

export async function getCatalogue(shopId: string, id: string, gstPercent: string) {
  if (!isUuid(id)) return null;
  const [c] = await db
    .select()
    .from(catalogues)
    .where(and(eq(catalogues.shopId, shopId), eq(catalogues.id, id)))
    .limit(1);
  if (!c) return null;
  const [entries, [{ total }]] = await Promise.all([
    catalogueEntries(shopId, c.id, c.showPrice, gstPercent),
    db.select({ total: count() }).from(catalogueItems).where(eq(catalogueItems.catalogueId, c.id)),
  ]);
  return { catalogue: c, entries, total, expired: isExpired(c.expiresOn) };
}

/** For the public page: no login. Returns null when the link is unknown. */
export async function getPublicCatalogue(slug: string) {
  if (!/^[A-Za-z0-9]{12,40}$/.test(slug)) return null;
  const [row] = await db
    .select({ catalogue: catalogues, shop: shops })
    .from(catalogues)
    .innerJoin(shops, eq(shops.id, catalogues.shopId))
    .where(eq(catalogues.slug, slug))
    .limit(1);
  if (!row) return null;
  const { catalogue, shop } = row;
  // Only what a customer should see about the shop.
  const publicShop = { name: shop.name, address: shop.address, phone: shop.phone, logoUrl: shop.logoUrl, gstPercent: shop.gstPercent };
  if (isExpired(catalogue.expiresOn)) return { catalogue, shop: publicShop, entries: [], expired: true };
  const entries = await catalogueEntries(shop.id, catalogue.id, catalogue.showPrice, shop.gstPercent);
  return { catalogue, shop: publicShop, entries, expired: false };
}

/** Items of the shop among the given ids (any status), used when creating a catalogue. */
export async function shopItemIds(shopId: string, ids: string[]) {
  if (!ids.length) return [];
  const rows = await db
    .select({ id: items.id })
    .from(items)
    .where(and(eq(items.shopId, shopId), inArray(items.id, ids)));
  return rows.map((r) => r.id);
}
