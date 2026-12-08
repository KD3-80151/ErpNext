// Weights are handled as integer milligrams in code to avoid floating point errors,
// and stored as numeric(10,3) grams.

/** "12.345" grams → 12345 mg, or null if invalid (max 3 decimals). */
export function gramsToMg(input: string): number | null {
  const cleaned = input.replace(/[,\s]/g, "");
  if (!/^\d{1,6}(\.\d{0,3})?$/.test(cleaned)) return null;
  const [g, frac = ""] = cleaned.split(".");
  return Number(g) * 1000 + Number(frac.padEnd(3, "0"));
}

/** 12345 mg → "12.345". */
export function mgToGrams(mg: number): string {
  return `${Math.floor(mg / 1000)}.${String(mg % 1000).padStart(3, "0")}`;
}

export function formatGrams(grams: string | number): string {
  return `${Number(grams).toLocaleString("en-IN", { minimumFractionDigits: 3, maximumFractionDigits: 3 })} g`;
}
