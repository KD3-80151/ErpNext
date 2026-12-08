// Purities, rate units and derived rates. Shared by browser and server.
import { mulDivRound } from "@/lib/calc/int";

export type Metal = "gold" | "silver";

export const STANDARD_PURITIES = {
  gold: ["24K", "22K", "18K", "14K"],
  silver: ["999", "925"],
} as const;

/**
 * Gold purities not entered on the Rates page: their rate is worked out from today's 24K rate.
 * 14K is 58.5%. A shop's own purities are written like "60%" or "58.5%".
 */
const DERIVED_GOLD_BP: Record<string, number> = { "14K": 5850 };

/** Silver rates are per kg, gold per gram. */
export const RATE_UNIT_MG: Record<Metal, number> = { gold: 1000, silver: 1_000_000 };
export const rateUnitLabel = (metal: string) => (metal === "silver" ? "kg" : "g");
export const rateUnitMg = (metal: string) => (metal === "silver" ? RATE_UNIT_MG.silver : RATE_UNIT_MG.gold);

/** "60%" → 6000 basis points; null if it is not a percent purity. */
export function customPurityBp(purity: string): number | null {
  const m = /^(\d{1,2}(?:\.\d{1,2})?)%$/.exec(purity);
  if (!m) return null;
  const [whole, frac = ""] = m[1].split(".");
  const bp = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return bp > 0 && bp < 10000 ? bp : null;
}

/** 6000 → "60%", 5850 → "58.5%". */
export function customPurityCode(bp: number): string {
  return `${Number((bp / 100).toFixed(2))}%`;
}

/** The shop's own gold purities, stored in shops.settings.customPurities as basis points. */
export function getCustomPurities(settings: unknown): string[] {
  const list = (settings as { customPurities?: unknown } | null)?.customPurities;
  if (!Array.isArray(list)) return [];
  return list
    .filter((v): v is number => Number.isInteger(v) && v > 0 && v < 10000)
    .sort((a, b) => b - a)
    .map(customPurityCode);
}

/** Purity choices for a metal: standard ones, then the shop's own (gold only). */
export function purityOptions(metal: Metal, custom: string[]): string[] {
  return metal === "gold" ? [...STANDARD_PURITIES.gold, ...custom] : [...STANDARD_PURITIES.silver];
}

export function isValidPurity(metal: Metal, purity: string): boolean {
  if ((STANDARD_PURITIES[metal] as readonly string[]).includes(purity)) return true;
  return metal === "gold" && customPurityBp(purity) !== null;
}

/**
 * Today's rate for a metal/purity in paise per unit (gold: per gram, silver: per kg).
 * rates is { "gold:24K": paise, ... } as saved on the Rates page.
 */
export function rateFor(rates: Record<string, number>, metal: string, purity: string): number | undefined {
  const direct = rates[`${metal}:${purity}`];
  if (direct) return direct;
  if (metal !== "gold") return undefined;
  const bp = DERIVED_GOLD_BP[purity] ?? customPurityBp(purity);
  const base = rates["gold:24K"];
  return bp && base ? mulDivRound(base, bp, 10000) : undefined;
}
