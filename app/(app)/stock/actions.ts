"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { categories, itemImages, items, shops } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { rupeesToPaise } from "@/lib/money";
import { isUuid } from "@/lib/stock";
import { getCustomPurities, isValidPurity, STANDARD_PURITIES } from "@/lib/purity";
import { PHOTO_BUCKET } from "@/lib/stock-config";
import { gramsToMg, mgToGrams } from "@/lib/weight";

export type SaveItemResult = { error: string } | { id: string; tagNo: string; oldPhotoUrls: string[] };

// Amount columns are 32-bit integers of paise: max about ₹2.1 crore per amount.
const MAX_INT = 2_147_483_647;

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Text is too long (max ${max})`)
    .transform((v) => v || null);

const schema = z.object({
  name: text(100),
  categoryId: z.string().refine(isUuid, "Choose a category"),
  metal: z.enum(["gold", "silver"], "Choose a metal"),
  purity: z.string(),
  grossWt: z.string().trim(),
  stoneWt: z.string().trim(),
  huid: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z0-9]{6})?$/, "HUID must be 6 letters/numbers")
    .transform((v) => v || null),
  makingType: z.enum(["per_gram", "percent", "fixed"], "Choose a making charge type"),
  makingValue: z.string().trim(),
  stoneCharges: z.string().trim(),
  otherCharges: z.string().trim(),
  status: z.enum(["in_stock", "sold", "reserved", "on_approval"]),
  supplier: text(100),
  purchaseCost: z.string().trim(),
  notes: text(500),
});

/** Empty → 0; otherwise paise, or null if invalid. */
function amount(v: string): number | null {
  if (!v) return 0;
  const p = rupeesToPaise(v);
  return p === null || p > MAX_INT ? null : p;
}

export async function saveItem(itemId: string | null, formData: FormData): Promise<SaveItemResult> {
  const { user, profile, shop } = await getSession();
  if (!profile || !shop) return { error: "Your account is not linked to a shop." };
  const isOwner = profile.role === "owner";
  const shopId = profile.shopId;
  if (itemId && !isUuid(itemId)) return { error: "Item not found." };

  const field = (name: string, fallback = "") => String(formData.get(name) ?? fallback);
  const parsed = schema.safeParse({
    name: field("name"),
    categoryId: field("categoryId"),
    metal: field("metal"),
    purity: field("purity"),
    grossWt: field("grossWt"),
    stoneWt: field("stoneWt"),
    huid: field("huid"),
    makingType: field("makingType"),
    makingValue: field("makingValue"),
    stoneCharges: field("stoneCharges"),
    otherCharges: field("otherCharges"),
    status: field("status", "in_stock"),
    supplier: field("supplier"),
    purchaseCost: field("purchaseCost"),
    notes: field("notes"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  // Standard purities, or one of the shop's own gold purities (an item keeps its purity if it was removed later).
  const known =
    (STANDARD_PURITIES[d.metal] as readonly string[]).includes(d.purity) ||
    (d.metal === "gold" && getCustomPurities(shop.settings).includes(d.purity));
  if (!isValidPurity(d.metal, d.purity) || (!known && !itemId)) return { error: "Choose a purity for this metal." };

  const gross = gramsToMg(d.grossWt);
  if (gross === null || gross <= 0) return { error: "Enter gross weight in grams (up to 3 decimals)." };
  const stone = d.stoneWt ? gramsToMg(d.stoneWt) : 0;
  if (stone === null) return { error: "Stone weight is not valid (up to 3 decimals)." };
  if (stone >= gross) return { error: "Stone weight must be less than gross weight." };

  const makingValue = amount(d.makingValue);
  if (makingValue === null) return { error: "Making charge value is not valid." };
  if (d.makingType === "percent" && makingValue > 100 * 100) return { error: "Making percent cannot be more than 100." };
  const stoneCharges = amount(d.stoneCharges);
  const otherCharges = amount(d.otherCharges);
  const purchaseCost = amount(d.purchaseCost);
  if (stoneCharges === null || otherCharges === null || purchaseCost === null) {
    return { error: "One of the amounts is not valid (use numbers like 1500 or 1500.50)." };
  }

  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.id, d.categoryId), eq(categories.shopId, shopId)));
  if (!category) return { error: "Choose a category." };

  // The photo is already uploaded by the browser; only accept files from this shop's folder.
  const photoUrl = field("photoUrl") || null;
  const photoPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${PHOTO_BUCKET}/${shopId}/`;
  if (photoUrl && !photoUrl.startsWith(photoPrefix)) return { error: "Invalid photo." };

  const values = {
    name: d.name,
    categoryId: d.categoryId,
    metal: d.metal,
    purity: d.purity,
    grossWt: mgToGrams(gross),
    stoneWt: mgToGrams(stone),
    netWt: mgToGrams(gross - stone),
    huid: d.huid,
    makingType: d.makingType,
    makingValue,
    stoneChargesPaise: stoneCharges,
    otherChargesPaise: otherCharges,
    supplier: d.supplier,
    notes: d.notes,
    // Purchase cost is owner-only: staff edits never touch it.
    ...(isOwner ? { purchaseCostPaise: d.purchaseCost ? purchaseCost : null } : {}),
  };

  const result = await db.transaction(async (tx) => {
    let id: string;
    let tagNo: string;

    if (itemId) {
      const [row] = await tx
        .update(items)
        .set({ ...values, status: d.status, updatedAt: new Date() })
        .where(and(eq(items.id, itemId), eq(items.shopId, shopId)))
        .returning({ id: items.id, tagNo: items.tagNo });
      if (!row) return null;
      ({ id, tagNo } = row);
    } else {
      // The row lock on the shop keeps tag numbers unique even if two people add at once.
      const [{ seq }] = await tx
        .update(shops)
        .set({ tagSeq: sql`${shops.tagSeq} + 1` })
        .where(eq(shops.id, shopId))
        .returning({ seq: shops.tagSeq });
      tagNo = `T${String(seq).padStart(5, "0")}`;
      const [row] = await tx
        .insert(items)
        .values({ ...values, shopId, tagNo, createdBy: user.id })
        .returning({ id: items.id });
      id = row.id;
    }

    let oldPhotoUrls: string[] = [];
    if (photoUrl) {
      const removed = await tx
        .delete(itemImages)
        .where(and(eq(itemImages.itemId, id), eq(itemImages.shopId, shopId)))
        .returning({ original: itemImages.originalUrl, processed: itemImages.processedUrl });
      oldPhotoUrls = removed.flatMap((r) => [r.original, r.processed]).filter((u): u is string => Boolean(u));
      await tx.insert(itemImages).values({ shopId, itemId: id, originalUrl: photoUrl });
    }

    return { id, tagNo, oldPhotoUrls };
  });

  if (!result) return { error: "Item not found." };
  revalidatePath("/stock");
  return result;
}

/** Used by the camera scanner: item id for a scanned tag number, or null. */
export async function findItemByTag(code: string): Promise<string | null> {
  const { profile } = await getSession();
  if (!profile) return null;
  const tagNo = String(code).trim().toUpperCase().slice(0, 30);
  const [row] = await db
    .select({ id: items.id })
    .from(items)
    .where(and(eq(items.shopId, profile.shopId), eq(items.tagNo, tagNo)))
    .limit(1);
  return row?.id ?? null;
}
