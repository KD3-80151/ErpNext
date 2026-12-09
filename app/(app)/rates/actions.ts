"use server";

import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { auditLog, metalRates } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { todayIST } from "@/lib/date";
import { rupeesToPaise } from "@/lib/money";
import { ALL_RATE_FIELDS, rateKey } from "@/lib/rate-config";

export type RatesState = { error?: string; saved?: number } | undefined;

// Max sane rate: gold ₹10,00,000 per gram, silver ₹1 crore per kg (guards against an extra zero or two).
const MAX_PAISE = { gold: 1_000_000 * 100, silver: 10_000_000 * 100 };

export async function saveTodayRates(_prev: RatesState, formData: FormData): Promise<RatesState> {
  const { user, profile } = await getSession();
  if (!profile) return { error: "Your account is not linked to a shop." };
  if (profile.role !== "owner") return { error: "Only the owner can change rates." };

  const date = todayIST();
  const rows: (typeof metalRates.$inferInsert)[] = [];

  for (const f of ALL_RATE_FIELDS) {
    const raw = String(formData.get(rateKey(f.metal, f.purity)) ?? "").trim();
    if (!raw) continue;
    const paise = rupeesToPaise(raw);
    if (paise === null || paise <= 0) return { error: `${f.label}: enter a valid rate like 7250 or 7250.50.` };
    if (paise > MAX_PAISE[f.metal]) return { error: `${f.label}: rate looks too high. Please check.` };
    rows.push({
      shopId: profile.shopId,
      date,
      metal: f.metal,
      purity: f.purity,
      ratePerGramPaise: paise,
      createdBy: user.id,
    });
  }

  if (rows.length === 0) return { error: "Enter at least one rate." };

  await db
    .insert(metalRates)
    .values(rows)
    .onConflictDoUpdate({
      target: [metalRates.shopId, metalRates.date, metalRates.metal, metalRates.purity],
      set: {
        ratePerGramPaise: sql`excluded.rate_per_gram_paise`,
        createdBy: sql`excluded.created_by`,
      },
    });

  await db.insert(auditLog).values({
    shopId: profile.shopId,
    userId: user.id,
    action: "save",
    entity: "rates",
    data: { date, rates: Object.fromEntries(rows.map((r) => [`${r.metal} ${r.purity}`, r.ratePerGramPaise])) },
  });

  revalidatePath("/rates");
  revalidatePath("/dashboard");
  return { saved: rows.length };
}
