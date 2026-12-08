import { assertNonNegativeInt, mulDivRound } from "./int";

export type GstSplit = { cgstPaise: number; sgstPaise: number; igstPaise: number; totalPaise: number };

/**
 * Inter-state (IGST) only when both states are known and differ.
 * A customer with no state is treated as local (CGST + SGST).
 */
export function isInterState(shopState: string | null | undefined, customerState: string | null | undefined): boolean {
  const a = shopState?.trim().toLowerCase();
  const b = customerState?.trim().toLowerCase();
  return Boolean(a && b && a !== b);
}

/** GST on the taxable value. gstBp is basis points (3% = 300). CGST and SGST are equal halves. */
export function computeGst(taxablePaise: number, gstBp: number, interState: boolean): GstSplit {
  assertNonNegativeInt(taxablePaise, "Taxable value");
  assertNonNegativeInt(gstBp, "GST rate");
  if (interState) {
    const igst = mulDivRound(taxablePaise, gstBp, 10000);
    return { cgstPaise: 0, sgstPaise: 0, igstPaise: igst, totalPaise: igst };
  }
  const half = mulDivRound(taxablePaise, gstBp, 20000);
  return { cgstPaise: half, sgstPaise: half, igstPaise: 0, totalPaise: half * 2 };
}

/**
 * "₹500 off the final amount" turned into a discount before GST, so the bill's GST stays correct.
 * 500 at 3% GST → 485.44 off the taxable value (and 14.56 less GST).
 */
export function discountFromFinalAmount(amountOffPaise: number, gstBp: number): number {
  assertNonNegativeInt(amountOffPaise, "Discount");
  assertNonNegativeInt(gstBp, "GST rate");
  return mulDivRound(amountOffPaise, 10000, 10000 + gstBp);
}

/** Round to the nearest rupee (50 paise and above go up). roundOff = rounded − original. */
export function roundToRupee(paise: number): { roundedPaise: number; roundOffPaise: number } {
  const roundedPaise = mulDivRound(paise, 1, 100) * 100;
  return { roundedPaise, roundOffPaise: roundedPaise - paise };
}
