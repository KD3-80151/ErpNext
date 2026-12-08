import { assertNonNegativeInt, mulDivRound } from "./int";

export type OldGoldInput = {
  /** Weight of the old piece in milligrams. */
  grossWtMg: number;
  /** Melting loss to cut from the weight, in basis points (10% = 1000). */
  lessBp: number;
  /** The shop's buying rate in paise per rate unit (usually lower than the selling rate). */
  ratePerGramPaise: number;
  /** 1000 = rate per gram (gold), 1,000,000 = per kg (silver). Default per gram. */
  rateUnitMg?: number;
};

export type OldGoldValue = { lessWtMg: number; netWtMg: number; valuePaise: number };

/** Old gold: weight − less %, × buying rate. 2 g less 10% at ₹6,500 → 1.800 g → ₹11,700. */
export function oldGoldValue({ grossWtMg, lessBp, ratePerGramPaise, rateUnitMg = 1000 }: OldGoldInput): OldGoldValue {
  assertNonNegativeInt(grossWtMg, "Old gold weight");
  assertNonNegativeInt(lessBp, "Less %");
  assertNonNegativeInt(ratePerGramPaise, "Old gold rate");
  if (lessBp > 10000) throw new RangeError("Less % cannot be more than 100");
  const lessWtMg = mulDivRound(grossWtMg, lessBp, 10000);
  const netWtMg = grossWtMg - lessWtMg;
  if (!Number.isSafeInteger(rateUnitMg) || rateUnitMg <= 0) throw new RangeError("Rate unit is not valid");
  return { lessWtMg, netWtMg, valuePaise: mulDivRound(netWtMg, ratePerGramPaise, rateUnitMg) };
}
