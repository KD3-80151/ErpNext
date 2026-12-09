"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { auditLog, catalogueItems, catalogues } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { newSlug, shopItemIds } from "@/lib/catalogues";
import { todayIST } from "@/lib/date";
import { isUuid } from "@/lib/stock";

const schema = z.object({
  title: z.string().trim().min(1, "Give the catalogue a name").max(100, "Name is too long"),
  note: z.string().trim().max(300, "Note is too long"),
  showPrice: z.boolean(),
  expiresOn: z
    .string()
    .refine((v) => v === "" || (/^\d{4}-\d{2}-\d{2}$/.test(v) && v >= todayIST()), "Expiry must be today or later")
    .transform((v) => v || null),
  itemIds: z.array(z.string().refine(isUuid)).min(1, "Choose at least one item").max(300, "Up to 300 items per catalogue"),
});

export async function createCatalogue(input: z.input<typeof schema>): Promise<{ error: string } | { id: string }> {
  const { user, profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const shopId = profile.shopId;

  // Keep the chosen order, only this shop's items, no repeats.
  const allowed = new Set(await shopItemIds(shopId, d.itemIds));
  const ids = [...new Set(d.itemIds)].filter((id) => allowed.has(id));
  if (!ids.length) return { error: "Choose at least one item." };

  const id = await db.transaction(async (tx) => {
    const [c] = await tx
      .insert(catalogues)
      .values({ shopId, slug: newSlug(), title: d.title, note: d.note || null, showPrice: d.showPrice, expiresOn: d.expiresOn, createdBy: user.id })
      .returning({ id: catalogues.id });
    await tx.insert(catalogueItems).values(ids.map((itemId, sort) => ({ catalogueId: c.id, itemId, shopId, sort })));
    await tx.insert(auditLog).values({ shopId, userId: user.id, action: "create", entity: "catalogue", entityId: c.id, data: { title: d.title, items: ids.length } });
    return c.id;
  });
  revalidatePath("/catalogues");
  return { id };
}

export async function deleteCatalogue(id: string): Promise<{ error: string } | { ok: true }> {
  const { user, profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  if (profile.role !== "owner") return { error: "Only the owner can delete a catalogue." };
  if (!isUuid(id)) return { error: "Catalogue not found." };
  const [gone] = await db
    .delete(catalogues)
    .where(and(eq(catalogues.id, id), eq(catalogues.shopId, profile.shopId)))
    .returning({ title: catalogues.title });
  if (gone) {
    await db.insert(auditLog).values({ shopId: profile.shopId, userId: user.id, action: "delete", entity: "catalogue", entityId: id, data: { title: gone.title } });
  }
  revalidatePath("/catalogues");
  return { ok: true };
}
