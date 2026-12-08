// Money is stored as integer paise. These helpers convert for display and input.

/** "62500", "62,500.5", "₹ 62500.25" → paise (integer), or null if invalid. */
export function rupeesToPaise(input: string): number | null {
  const cleaned = input.replace(/[₹,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [rupees, frac = ""] = cleaned.split(".");
  return Number(rupees) * 100 + Number(frac.padEnd(2, "0"));
}

/** paise → "62500" or "62500.25" (for filling an input box). */
export function paiseToRupeesInput(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const rem = paise % 100;
  return rem === 0 ? String(rupees) : `${rupees}.${String(rem).padStart(2, "0")}`;
}

/** paise → "₹62,500" / "₹62,500.25" in Indian digit grouping. */
export function formatINR(paise: number): string {
  const hasPaise = paise % 100 !== 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasPaise ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}
