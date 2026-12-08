"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { shops } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { INDIA_STATES } from "@/lib/india-states";
import { LABEL_LIMITS } from "@/lib/label";
import { customPurityBp } from "@/lib/purity";

export type SettingsState = { error?: string; saved?: boolean } | undefined;

const optional = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v));

const schema = z.object({
  name: z.string().trim().min(1, "Shop name is required").max(100),
  address: optional.pipe(z.string().max(300).nullable()),
  phone: optional.pipe(
    z
      .string()
      .regex(/^\+?[0-9 ]{10,15}$/, "Phone must be 10 digits (you can add +91)")
      .nullable(),
  ),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .transform((v) => (v === "" ? null : v))
    .pipe(
      z
        .string()
        .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "GSTIN is not valid (15 characters, e.g. 22AAAAA0000A1Z5)")
        .nullable(),
    ),
  state: optional.pipe(
    z
      .string()
      .refine((v) => (INDIA_STATES as readonly string[]).includes(v), "Choose a state from the list")
      .nullable(),
  ),
  invoicePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{1,10}$/, "Invoice prefix: 1 to 10 letters or numbers, no spaces"),
  gstPercent: z.coerce.number().min(0, "GST % must be 0 to 100").max(100, "GST % must be 0 to 100"),
});

export async function saveSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  if (profile.role !== "owner") return { error: "Only the owner can change settings." };

  const parsed = schema.safeParse({
    name: formData.get("name") ?? "",
    address: formData.get("address") ?? "",
    phone: formData.get("phone") ?? "",
    gstin: formData.get("gstin") ?? "",
    state: formData.get("state") ?? "",
    invoicePrefix: formData.get("invoicePrefix") ?? "",
    gstPercent: formData.get("gstPercent") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const d = parsed.data;
  await db
    .update(shops)
    .set({
      name: d.name,
      address: d.address,
      phone: d.phone,
      gstin: d.gstin,
      state: d.state,
      invoicePrefix: d.invoicePrefix,
      gstPercent: d.gstPercent.toFixed(2),
      updatedAt: new Date(),
    })
    .where(eq(shops.id, profile.shopId));

  revalidatePath("/", "layout");
  return { saved: true };
}

/** Called after the browser has uploaded the logo to Storage. Saves its public URL. */
export async function saveLogoUrl(url: string): Promise<{ error?: string }> {
  const { profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  if (profile.role !== "owner") return { error: "Only the owner can change the logo." };

  // Only accept files inside this shop's own folder of our bucket.
  const marker = "/storage/v1/object/public/shop-assets/";
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  if (!url.startsWith(base + marker + profile.shopId + "/")) return { error: "Invalid logo URL." };

  await db.update(shops).set({ logoUrl: url, updatedAt: new Date() }).where(eq(shops.id, profile.shopId));
  revalidatePath("/settings");
  return {};
}

export async function removeLogoUrl(): Promise<{ error?: string }> {
  const { profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  if (profile.role !== "owner") return { error: "Only the owner can change the logo." };

  await db.update(shops).set({ logoUrl: null, updatedAt: new Date() }).where(eq(shops.id, profile.shopId));
  revalidatePath("/settings");
  return {};
}

const labelSchema = z.object({
  widthMm: z.coerce
    .number()
    .min(LABEL_LIMITS.minWidth, `Width must be ${LABEL_LIMITS.minWidth} to ${LABEL_LIMITS.maxWidth} mm`)
    .max(LABEL_LIMITS.maxWidth, `Width must be ${LABEL_LIMITS.minWidth} to ${LABEL_LIMITS.maxWidth} mm`),
  heightMm: z.coerce
    .number()
    .min(LABEL_LIMITS.minHeight, `Height must be ${LABEL_LIMITS.minHeight} to ${LABEL_LIMITS.maxHeight} mm`)
    .max(LABEL_LIMITS.maxHeight, `Height must be ${LABEL_LIMITS.minHeight} to ${LABEL_LIMITS.maxHeight} mm`),
  shortName: z.string().trim().max(LABEL_LIMITS.maxName, `Short name: max ${LABEL_LIMITS.maxName} characters`),
});

export async function saveLabelSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return { error: "Your account is not linked to a shop." };
  if (profile.role !== "owner") return { error: "Only the owner can change settings." };

  const parsed = labelSchema.safeParse({
    widthMm: formData.get("widthMm") ?? "",
    heightMm: formData.get("heightMm") ?? "",
    shortName: formData.get("shortName") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await db
    .update(shops)
    .set({ settings: { ...(shop.settings as object), label: parsed.data }, updatedAt: new Date() })
    .where(eq(shops.id, profile.shopId));

  revalidatePath("/settings");
  return { saved: true };
}

/** The shop's own gold purities (e.g. 60%), stored as basis points in shops.settings. */
export async function saveCustomPurities(list: string[]): Promise<{ error?: string }> {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return { error: "Your account is not linked to a shop." };
  if (profile.role !== "owner") return { error: "Only the owner can change settings." };
  if (!Array.isArray(list) || list.length > 20) return { error: "Up to 20 purities." };

  const bps: number[] = [];
  for (const raw of list) {
    const bp = customPurityBp(`${String(raw).trim().replace(/%$/, "")}%`);
    if (bp === null) return { error: `"${raw}" is not a valid percent. Use a number between 1 and 99.99.` };
    if (!bps.includes(bp)) bps.push(bp);
  }

  await db
    .update(shops)
    .set({ settings: { ...(shop.settings as object), customPurities: bps.sort((a, b) => b - a) }, updatedAt: new Date() })
    .where(eq(shops.id, profile.shopId));
  revalidatePath("/", "layout");
  return {};
}

export async function saveInvoiceTerms(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const { profile, shop } = await getSession();
  if (!profile || !shop) return { error: "Your account is not linked to a shop." };
  if (profile.role !== "owner") return { error: "Only the owner can change settings." };
  const terms = String(formData.get("terms") ?? "").trim();
  if (terms.length > 1000) return { error: "Terms are too long (max 1000 characters)." };

  await db
    .update(shops)
    .set({ settings: { ...(shop.settings as object), invoiceTerms: terms }, updatedAt: new Date() })
    .where(eq(shops.id, profile.shopId));
  revalidatePath("/settings");
  return { saved: true };
}
