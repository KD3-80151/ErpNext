// Shared by the billing screen (browser) and server code.

export const PAYMENT_MODES = [
  { value: "cash", label: "Cash" },
  { value: "upi", label: "UPI" },
  { value: "card", label: "Card" },
  { value: "bank", label: "Bank transfer" },
] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number]["value"];

export const paymentModeLabel = (v: string) => PAYMENT_MODES.find((m) => m.value === v)?.label ?? v;

/** "gold" → "Gold". */
export const metalLabel = (m: string) => m.charAt(0).toUpperCase() + m.slice(1);

export const BILL_TYPE_LABEL = { tax_invoice: "Tax invoice", estimate: "Estimate" } as const;

export const ESTIMATE_PREFIX = "EST";
export const DEFAULT_HSN = "7113";

/** Indian financial year for a "YYYY-MM-DD" date: April to March. 2026-12-08 → "2026-27". */
export function financialYear(ymd: string): string {
  const year = Number(ymd.slice(0, 4));
  const month = Number(ymd.slice(5, 7));
  const start = month >= 4 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** "INV", "2026-27", 1 → "INV/2026-27/0001". */
export function billNumber(prefix: string, fy: string, seq: number): string {
  return `${prefix}/${fy}/${String(seq).padStart(4, "0")}`;
}
