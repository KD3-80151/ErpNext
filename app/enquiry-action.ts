"use server";

import { and, count, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { leads } from "@/db/schema";
import { normalizePhone } from "@/lib/phone";
import { PLANS } from "@/lib/site-config";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  shopName: z.string().trim().min(2, "Enter your shop's name").max(100),
  phone: z.string().max(20),
  city: z.string().trim().max(60),
  plan: z.string().max(20),
  message: z.string().trim().max(600, "Message is too long"),
  // Hidden field that people never fill in; simple bots do.
  website: z.string().max(200),
  startedAt: z.number(),
});

/** Public "request a demo" form on the website. */
export async function sendEnquiry(input: z.input<typeof schema>): Promise<{ error: string } | { ok: true }> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  // Bots: filled the hidden field, or submitted faster than a person can type.
  if (d.website || Date.now() - d.startedAt < 2500) return { ok: true };
  const phone = normalizePhone(d.phone);
  if (!phone) return { error: "Enter a valid 10-digit mobile number." };

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [{ n }] = await db.select({ n: count() }).from(leads).where(and(eq(leads.phone, phone), gte(leads.createdAt, since)));
  if (n >= 3) return { ok: true }; // already have it; do not store repeats

  await db.insert(leads).values({
    name: d.name,
    shopName: d.shopName,
    phone,
    city: d.city || null,
    plan: PLANS.some((p) => p.id === d.plan) ? d.plan : null,
    message: d.message || null,
  });
  return { ok: true };
}
