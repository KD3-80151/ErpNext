"use server";

import { randomUUID } from "node:crypto";
import { and, count, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { auditLog, itemImages, items } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { getPhotoItem } from "@/lib/photos";
import { AI_STYLES, genAiConfig, type AiStyle } from "@/lib/services/image-gen";
import { isUuid } from "@/lib/stock";
import { PHOTO_BUCKET } from "@/lib/stock-config";
import { adminClient } from "@/lib/supabase/admin";

/** AI pictures made by this shop today (India time). */
async function usedToday(shopId: string) {
  const [{ n }] = await db
    .select({ n: count() })
    .from(auditLog)
    .where(
      and(
        eq(auditLog.shopId, shopId),
        eq(auditLog.entity, "ai_photo"),
        eq(auditLog.action, "generate"),
        sql`(${auditLog.createdAt} at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date`,
      ),
    );
  return n;
}

export async function aiPhotosLeft(): Promise<number> {
  const { profile } = await getSession();
  if (!profile) return 0;
  return Math.max(0, genAiConfig().dailyLimit - (await usedToday(profile.shopId)));
}

/** Makes an AI picture from the item's main photo. Not linked to the item until saved. */
export async function generateAiPhoto(
  itemId: string,
  style: AiStyle,
): Promise<{ error: string } | { url: string; path: string; sourceUrl: string; left: number }> {
  const { user, profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  const cfg = genAiConfig();
  if (!cfg.enabled) return { error: "AI photos are turned off." };
  if (!cfg.service) return { error: `AI photos are not set up: ${cfg.problem}` };
  if (!isUuid(itemId) || !AI_STYLES.some((s) => s.id === style)) return { error: "Choose an item and a style." };
  const shopId = profile.shopId;

  const used = await usedToday(shopId);
  if (used >= cfg.dailyLimit) return { error: `Today's limit of ${cfg.dailyLimit} AI photos is used up. It resets at midnight.` };

  const item = await getPhotoItem(shopId, itemId);
  if (!item) return { error: "Item not found." };
  if (!item.photo) return { error: "This item has no photo yet. Take or edit one first." };

  try {
    const src = await fetch(item.photo, { signal: AbortSignal.timeout(10_000) });
    if (!src.ok) throw new Error("Could not read the item's photo.");
    const sharp = (await import("sharp")).default;
    // Count the attempt before calling the service, so failures also use up quota (as they do at Google).
    await db.insert(auditLog).values({ shopId, userId: user.id, action: "generate", entity: "ai_photo", entityId: itemId, data: { style, provider: cfg.service.name } });
    const input = await sharp(Buffer.from(await src.arrayBuffer())).resize(1024, 1024, { fit: "inside" }).jpeg({ quality: 90 }).toBuffer();
    const result = await cfg.service.generate({ image: input, mime: "image/jpeg", style, itemTitle: item.description });
    const webp = await sharp(result.image).resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).webp({ quality: 88 }).toBuffer();
    const path = `${shopId}/ai/${randomUUID()}.webp`;
    const bucket = adminClient().storage.from(PHOTO_BUCKET);
    const { error } = await bucket.upload(path, webp, { contentType: "image/webp", cacheControl: "31536000" });
    if (error) throw new Error(`Could not store the picture: ${error.message}`);
    return { url: bucket.getPublicUrl(path).data.publicUrl, path, sourceUrl: item.photo, left: Math.max(0, cfg.dailyLimit - used - 1) };
  } catch (err) {
    console.error("generateAiPhoto", err);
    return { error: err instanceof Error ? err.message : "Could not make the AI photo." };
  }
}

const ownAiPath = (shopId: string, path: string) => new RegExp(`^${shopId}/ai/[0-9a-f-]{36}\\.webp$`).test(path);

/** Saves a checked AI picture as the item's main photo. "Design looks accurate" must be ticked. */
export async function saveAiPhoto(input: { itemId: string; path: string; accurate: boolean }): Promise<{ error: string } | { ok: true }> {
  const { user, profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  if (input.accurate !== true) return { error: "Tick “Design looks accurate” after checking the picture against the real piece." };
  const shopId = profile.shopId;
  if (!isUuid(input.itemId) || !ownAiPath(shopId, input.path)) return { error: "Invalid picture." };

  const item = await getPhotoItem(shopId, input.itemId);
  if (!item) return { error: "Item not found." };
  const aiUrl = adminClient().storage.from(PHOTO_BUCKET).getPublicUrl(input.path).data.publicUrl;

  await db.transaction(async (tx) => {
    await tx.update(itemImages).set({ isPrimary: false }).where(and(eq(itemImages.itemId, item.id), eq(itemImages.shopId, shopId)));
    // The photo it was made from is kept as the "original".
    await tx.insert(itemImages).values({ shopId, itemId: item.id, originalUrl: item.photo ?? aiUrl, processedUrl: aiUrl, isPrimary: true });
    await tx.insert(auditLog).values({ shopId, userId: user.id, action: "save", entity: "ai_photo", entityId: item.id, data: { tagNo: item.tagNo, checked: true } });
    await tx.update(items).set({ updatedAt: new Date() }).where(eq(items.id, item.id));
  });
  revalidatePath("/photos");
  revalidatePath("/stock", "layout");
  return { ok: true };
}

/** Deletes an AI picture that was not wanted. */
export async function discardAiPhoto(path: string): Promise<void> {
  const { profile } = await getSession();
  if (!profile || !ownAiPath(profile.shopId, path)) return;
  await adminClient().storage.from(PHOTO_BUCKET).remove([path]);
}
