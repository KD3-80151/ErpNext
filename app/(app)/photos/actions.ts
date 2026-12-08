"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { itemImages, items } from "@/db/schema";
import type { BillItemOption } from "@/app/(app)/billing/types";
import { getSession } from "@/lib/auth";
import { searchBillableItems } from "@/lib/billing";
import { isUuid } from "@/lib/stock";
import { PHOTO_BUCKET } from "@/lib/stock-config";

export async function searchItemsForPhotos(query: string): Promise<BillItemOption[]> {
  const { profile } = await getSession();
  if (!profile) return [];
  return searchBillableItems(profile.shopId, String(query).slice(0, 50), 8, true);
}

/**
 * Called after the browser uploaded both files. The edited photo becomes the item's main photo;
 * earlier photos are kept (no longer main).
 */
export async function saveStudioPhoto(input: {
  itemId: string;
  originalUrl: string;
  processedUrl: string;
}): Promise<{ error: string } | { ok: true }> {
  const { profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  const shopId = profile.shopId;
  if (!isUuid(String(input.itemId))) return { error: "Choose an item." };

  // Only files uploaded into this shop's own folder are accepted.
  const prefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${shopId}/`;
  for (const url of [input.originalUrl, input.processedUrl]) {
    if (typeof url !== "string" || !url.startsWith(prefix) || url.length > 500) return { error: "Invalid photo." };
  }

  const [item] = await db
    .select({ id: items.id })
    .from(items)
    .where(and(eq(items.id, input.itemId), eq(items.shopId, shopId)))
    .limit(1);
  if (!item) return { error: "Item not found." };

  await db.transaction(async (tx) => {
    await tx
      .update(itemImages)
      .set({ isPrimary: false })
      .where(and(eq(itemImages.itemId, item.id), eq(itemImages.shopId, shopId)));
    await tx.insert(itemImages).values({
      shopId,
      itemId: item.id,
      originalUrl: input.originalUrl,
      processedUrl: input.processedUrl,
      isPrimary: true,
    });
  });

  revalidatePath("/photos");
  revalidatePath("/stock", "layout");
  return { ok: true };
}
