import "server-only";
import { and, desc, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { metalRates } from "@/db/schema";
import { addDays } from "@/lib/date";
import { rateKey } from "@/lib/rate-config";

/** Rates for one date as { "gold:24K": paise, ... }. */
export async function getRatesForDate(shopId: string, date: string) {
  const rows = await db
    .select()
    .from(metalRates)
    .where(and(eq(metalRates.shopId, shopId), eq(metalRates.date, date)));
  const map: Record<string, number> = {};
  for (const r of rows) map[rateKey(r.metal, r.purity)] = r.ratePerGramPaise;
  return map;
}

/** Last `days` days of rates, newest date first: [{ date, rates: { "gold:24K": paise } }]. */
export async function getRateHistory(shopId: string, today: string, days = 30) {
  const rows = await db
    .select()
    .from(metalRates)
    .where(and(eq(metalRates.shopId, shopId), gte(metalRates.date, addDays(today, -days))))
    .orderBy(desc(metalRates.date));

  const byDate = new Map<string, Record<string, number>>();
  for (const r of rows) {
    const entry = byDate.get(r.date) ?? {};
    entry[rateKey(r.metal, r.purity)] = r.ratePerGramPaise;
    byDate.set(r.date, entry);
  }
  return [...byDate.entries()].map(([date, rates]) => ({ date, rates }));
}
