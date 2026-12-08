import "server-only";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/db";
import { categories, itemImages, items } from "@/db/schema";
import { getItemsByIds, toBillItemOption } from "@/lib/billing";

/** Latest edited photos, newest first, for the gallery on the Photos page. */
export async function recentStudioPhotos(shopId: string, limit = 12) {
  return db
    .select({
      id: itemImages.id,
      url: itemImages.processedUrl,
      itemId: items.id,
      tagNo: items.tagNo,
      name: items.name,
      category: categories.name,
      createdAt: itemImages.createdAt,
    })
    .from(itemImages)
    .innerJoin(items, eq(items.id, itemImages.itemId))
    .innerJoin(categories, eq(categories.id, items.categoryId))
    .where(and(eq(itemImages.shopId, shopId), isNotNull(itemImages.processedUrl)))
    .orderBy(desc(itemImages.createdAt))
    .limit(limit);
}

export async function getPhotoItem(shopId: string, id: string) {
  const [row] = await getItemsByIds(shopId, [id]);
  return row ? toBillItemOption(row) : null;
}
