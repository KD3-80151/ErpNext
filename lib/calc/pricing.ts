import { assertNonNegativeInt, mulDivRound } from "./int";

export type MakingType = "per_gram" | "percent" | "fixed";

export type LineInput = {
  /** Net weight in milligrams (5.250 g = 5250). */
  netWtMg: number;
  /** Metal rate in paise per rate unit (per gram unless rateUnitMg says otherwise). */
  ratePerGramPaise: number;
  /** Weight the rate is for, in mg: 1000 = per gram (gold), 1,000,000 = per kg (silver). Default per gram. */
  rateUnitMg?: number;
  makingType: MakingType;
  /** per_gram: paise per gram. percent: basis points (12.5% = 1250). fixed: paise. */
  makingValue: number;
  stonePaise: number;
  otherPaise: number;
};

export type LinePrice = {
  metalValuePaise: number;
  makingPaise: number;
  stonePaise: number;
  otherPaise: number;
  lineTotalPaise: number;
};

/** Metal value = net weight × rate (per gram by default, or per kg with rateUnitMg = 1,000,000). */
export function metalValue(netWtMg: number, ratePaise: number, rateUnitMg = 1000): number {
  assertNonNegativeInt(netWtMg, "Net weight");
  assertNonNegativeInt(ratePaise, "Rate");
  if (!Number.isSafeInteger(rateUnitMg) || rateUnitMg <= 0) throw new RangeError("Rate unit is not valid");
  return mulDivRound(netWtMg, ratePaise, rateUnitMg);
}

/** Making charge, on net weight (per gram) or on metal value (percent), or a fixed amount. */
export function makingCharge(type: MakingType, value: number, netWtMg: number, metalValuePaise: number): number {
  assertNonNegativeInt(value, "Making charge");
  switch (type) {
    case "per_gram":
      return mulDivRound(netWtMg, value, 1000);
    case "percent":
      return mulDivRound(metalValuePaise, value, 10000);
    case "fixed":
      return value;
  }
}

/** line total = metal value + making + stone + other. */
export function priceLine(input: LineInput): LinePrice {
  assertNonNegativeInt(input.stonePaise, "Stone charges");
  assertNonNegativeInt(input.otherPaise, "Other charges");
  const metalValuePaise = metalValue(input.netWtMg, input.ratePerGramPaise, input.rateUnitMg);
  const makingPaise = makingCharge(input.makingType, input.makingValue, input.netWtMg, metalValuePaise);
  return {
    metalValuePaise,
    makingPaise,
    stonePaise: input.stonePaise,
    otherPaise: input.otherPaise,
    lineTotalPaise: metalValuePaise + makingPaise + input.stonePaise + input.otherPaise,
  };
}
