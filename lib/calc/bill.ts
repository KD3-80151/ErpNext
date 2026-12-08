// Whole bill: lines → discount → GST → old gold → round off.
// Used by the billing screen (live totals) and again by the server when saving.
import { computeGst, discountFromFinalAmount, roundToRupee } from "./gst";
import { assertNonNegativeInt } from "./int";
import { oldGoldValue, type OldGoldInput, type OldGoldValue } from "./oldgold";
import { priceLine, type LineInput, type LinePrice } from "./pricing";

export type BillType = "tax_invoice" | "estimate";
/** before_gst: off the taxable value. after_gst: off the final amount (GST is recalculated). */
export type DiscountMode = "before_gst" | "after_gst";

export type BillInput = {
  type: BillType;
  lines: LineInput[];
  discountMode: DiscountMode;
  /** What the user typed, in paise. */
  discountPaise: number;
  oldGold: OldGoldInput[];
  /** GST rate in basis points (3% = 300). Ignored for estimates. */
  gstBp: number;
  interState: boolean;
};

export type BillTotals = {
  lines: LinePrice[];
  subtotalPaise: number;
  /** Discount taken off before GST (an after-GST discount is converted to this). */
  discountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  gstPaise: number;
  /** Taxable value + GST. GST is charged on the full new jewellery, before old gold. */
  invoiceTotalPaise: number;
  oldGold: OldGoldValue[];
  oldGoldPaise: number;
  roundOffPaise: number;
  /** What the customer pays: invoice total − old gold, rounded to the rupee. Negative = shop pays. */
  payablePaise: number;
  /** Set when the bill cannot be saved as entered. */
  error: string | null;
};

export function computeBill(input: BillInput): BillTotals {
  assertNonNegativeInt(input.discountPaise, "Discount");
  const gstBp = input.type === "estimate" ? 0 : input.gstBp;

  const lines = input.lines.map(priceLine);
  const subtotalPaise = lines.reduce((s, l) => s + l.lineTotalPaise, 0);

  let discountPaise =
    input.discountMode === "after_gst" ? discountFromFinalAmount(input.discountPaise, gstBp) : input.discountPaise;
  let error: string | null = null;
  if (discountPaise > subtotalPaise) {
    error = "Discount is more than the bill amount.";
    discountPaise = subtotalPaise;
  }

  const taxablePaise = subtotalPaise - discountPaise;
  const gst = computeGst(taxablePaise, gstBp, input.interState);
  const invoiceTotalPaise = taxablePaise + gst.totalPaise;

  const oldGold = input.oldGold.map(oldGoldValue);
  const oldGoldPaise = oldGold.reduce((s, o) => s + o.valuePaise, 0);

  const { roundedPaise, roundOffPaise } = roundToRupee(invoiceTotalPaise - oldGoldPaise);
  if (!error && roundedPaise < 0) error = "Old gold is worth more than the bill.";
  if (!error && input.lines.length === 0) error = "Add at least one item.";

  return {
    lines,
    subtotalPaise,
    discountPaise,
    taxablePaise,
    cgstPaise: gst.cgstPaise,
    sgstPaise: gst.sgstPaise,
    igstPaise: gst.igstPaise,
    gstPaise: gst.totalPaise,
    invoiceTotalPaise,
    oldGold,
    oldGoldPaise,
    roundOffPaise,
    payablePaise: roundedPaise,
    error,
  };
}
