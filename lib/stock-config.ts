// Shared by the stock form (browser) and server code.
export const PURITIES = {
  gold: ["24K", "22K", "18K", "14K"],
  silver: ["999", "925"],
} as const;

export const METALS = [
  { value: "gold", label: "Gold" },
  { value: "silver", label: "Silver" },
] as const;

export const MAKING_TYPES = [
  { value: "per_gram", label: "Per gram (₹/g)" },
  { value: "percent", label: "Percent of metal value (%)" },
  { value: "fixed", label: "Fixed amount (₹)" },
] as const;

export const STATUSES = [
  { value: "in_stock", label: "In stock" },
  { value: "reserved", label: "Reserved" },
  { value: "on_approval", label: "On approval" },
  { value: "sold", label: "Sold" },
] as const;

export const statusLabel = (v: string) => STATUSES.find((s) => s.value === v)?.label ?? v;

export const PHOTO_BUCKET = "item-photos";

export const selectClass =
  "h-9 w-full rounded-lg border border-input bg-background px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 md:text-sm";
