// Which rates the shop enters each day. Shared by the rates form, dashboard and history table.
export type Metal = "gold" | "silver";
export type Purity = "24K" | "22K" | "18K" | "14K" | "999" | "925";

export type RateField = { metal: Metal; purity: Purity; label: string };

/** Gold rates are per gram, silver per kg. */
export const unitText = (metal: string) => (metal === "silver" ? "per kg" : "per gram");

export const GOLD_FIELDS: RateField[] = [
  { metal: "gold", purity: "24K", label: "Gold 24K" },
  { metal: "gold", purity: "22K", label: "Gold 22K" },
  { metal: "gold", purity: "18K", label: "Gold 18K" },
];
// 14K and the shop's own purities (like 60%) are worked out from 24K, see lib/purity.ts.

export const SILVER_FIELDS: RateField[] = [
  { metal: "silver", purity: "999", label: "Silver 999" },
  { metal: "silver", purity: "925", label: "Silver 925" },
];

export const ALL_RATE_FIELDS = [...GOLD_FIELDS, ...SILVER_FIELDS];

export const rateKey = (metal: string, purity: string) => `${metal}:${purity}`;

// Used to auto-derive from the 24K rate.
export const DERIVE_FACTORS = { "22K": 0.916, "18K": 0.75 } as const;
