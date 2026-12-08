import { describe, expect, it } from "vitest";
import { computeBill, type BillInput } from "./bill";
import { computeGst, discountFromFinalAmount, isInterState, roundToRupee } from "./gst";
import { mulDivRound } from "./int";
import { oldGoldValue } from "./oldgold";
import { makingCharge, metalValue, priceLine } from "./pricing";
import { amountInWords, numberToIndianWords } from "./words";

const R = (rupees: number) => Math.round(rupees * 100); // rupees → paise, for readable tests

describe("mulDivRound", () => {
  it("rounds half up", () => {
    expect(mulDivRound(1, 1, 2)).toBe(1); // 0.5 → 1
    expect(mulDivRound(1, 1, 3)).toBe(0); // 0.33 → 0
    expect(mulDivRound(-1, 1, 2)).toBe(-1); // −0.5 → −1 (away from zero)
  });
  it("handles very large values without losing precision", () => {
    // 9,999,999.999 g × ₹2,00,000/g: the product is too big for normal numbers, the result is not.
    expect(mulDivRound(9_999_999_999, 20_000_000, 1000)).toBe(199_999_999_980_000);
  });
  it("refuses results too large to be exact", () => {
    expect(() => mulDivRound(9_999_999_999, 2_000_000_000, 1000)).toThrow(/too large/);
  });
  it("rejects fractions and division by zero", () => {
    expect(() => mulDivRound(1.5, 1, 1)).toThrow();
    expect(() => mulDivRound(1, 1, 0)).toThrow();
  });
});

describe("pricing", () => {
  it("metal value = net weight × rate", () => {
    expect(metalValue(5000, R(7000))).toBe(R(35000)); // 5 g × ₹7,000
    expect(metalValue(5250, R(7123))).toBe(R(37395.75)); // 5.25 g × ₹7,123
    expect(metalValue(1, R(7001))).toBe(700); // 0.001 g × ₹7,001 = ₹7.001 → ₹7.00
    expect(metalValue(0, R(7000))).toBe(0);
  });

  it("making: per gram, percent and fixed", () => {
    expect(makingCharge("per_gram", R(500), 5000, R(35000))).toBe(R(2500));
    expect(makingCharge("percent", 1250, 5000, R(35000))).toBe(R(4375)); // 12.5%
    expect(makingCharge("fixed", R(1500), 5000, R(35000))).toBe(R(1500));
    expect(makingCharge("per_gram", R(333), 1500, 0)).toBe(R(499.5));
  });

  it("line total = metal + making + stone + other", () => {
    expect(
      priceLine({
        netWtMg: 5000,
        ratePerGramPaise: R(7000),
        makingType: "per_gram",
        makingValue: R(500),
        stonePaise: R(1200),
        otherPaise: R(45),
      }),
    ).toEqual({
      metalValuePaise: R(35000),
      makingPaise: R(2500),
      stonePaise: R(1200),
      otherPaise: R(45),
      lineTotalPaise: R(38745),
    });
  });

  it("rejects negative or fractional inputs", () => {
    expect(() => metalValue(-1, 100)).toThrow();
    expect(() => metalValue(1.5, 100)).toThrow();
    expect(() => makingCharge("fixed", -5, 0, 0)).toThrow();
  });
});

describe("gst", () => {
  it("splits 3% into CGST 1.5% + SGST 1.5% for local customers", () => {
    expect(computeGst(R(37000), 300, false)).toEqual({
      cgstPaise: R(555),
      sgstPaise: R(555),
      igstPaise: 0,
      totalPaise: R(1110),
    });
  });
  it("charges IGST 3% for another state", () => {
    expect(computeGst(R(37000), 300, true)).toEqual({ cgstPaise: 0, sgstPaise: 0, igstPaise: R(1110), totalPaise: R(1110) });
  });
  it("keeps CGST and SGST equal when the half has odd paise", () => {
    const g = computeGst(R(100.01), 300, false); // 1.5% of 100.01 = 1.50015
    expect(g.cgstPaise).toBe(g.sgstPaise);
    expect(g.totalPaise).toBe(g.cgstPaise * 2);
  });
  it("uses a configurable GST rate", () => {
    expect(computeGst(R(10000), 500, true).igstPaise).toBe(R(500));
    expect(computeGst(R(10000), 0, false).totalPaise).toBe(0);
  });
  it("decides inter-state by comparing states", () => {
    expect(isInterState("Rajasthan", "Gujarat")).toBe(true);
    expect(isInterState("Rajasthan", " rajasthan ")).toBe(false);
    expect(isInterState("Rajasthan", null)).toBe(false); // unknown customer state → local
    expect(isInterState(null, "Gujarat")).toBe(false);
  });
  it("turns ₹500 off the final amount into a discount before GST", () => {
    expect(discountFromFinalAmount(R(500), 300)).toBe(R(485.44));
    expect(discountFromFinalAmount(R(500), 0)).toBe(R(500));
  });
  it("rounds to the nearest rupee", () => {
    expect(roundToRupee(R(38110.49))).toEqual({ roundedPaise: R(38110), roundOffPaise: -49 });
    expect(roundToRupee(R(38110.5))).toEqual({ roundedPaise: R(38111), roundOffPaise: 50 });
    expect(roundToRupee(R(38110))).toEqual({ roundedPaise: R(38110), roundOffPaise: 0 });
  });
});

describe("old gold", () => {
  it("cuts less % from the weight, then values it at the buying rate", () => {
    expect(oldGoldValue({ grossWtMg: 2000, lessBp: 1000, ratePerGramPaise: R(6500) })).toEqual({
      lessWtMg: 200,
      netWtMg: 1800,
      valuePaise: R(11700),
    });
  });
  it("works with no less % and with odd weights", () => {
    expect(oldGoldValue({ grossWtMg: 3333, lessBp: 0, ratePerGramPaise: R(6000) }).valuePaise).toBe(R(19998));
    expect(oldGoldValue({ grossWtMg: 3333, lessBp: 850, ratePerGramPaise: R(6000) })).toEqual({
      lessWtMg: 283, // 8.5% of 3.333 g = 0.2833 g
      netWtMg: 3050,
      valuePaise: R(18300),
    });
  });
  it("rejects less % over 100", () => {
    expect(() => oldGoldValue({ grossWtMg: 1000, lessBp: 10001, ratePerGramPaise: 1 })).toThrow();
  });
});

const ring = { netWtMg: 5000, ratePerGramPaise: R(7000), makingType: "per_gram" as const, makingValue: R(500), stonePaise: 0, otherPaise: 0 };
const base: BillInput = { type: "tax_invoice", lines: [ring], discountMode: "before_gst", discountPaise: 0, oldGold: [], gstBp: 300, interState: false };

describe("whole bill", () => {
  it("matches the worked example: discount before GST, GST on full gold, then old gold", () => {
    const b = computeBill({
      ...base,
      discountPaise: R(500),
      oldGold: [{ grossWtMg: 2000, lessBp: 1000, ratePerGramPaise: R(6500) }],
    });
    expect(b.subtotalPaise).toBe(R(37500));
    expect(b.taxablePaise).toBe(R(37000));
    expect(b.cgstPaise).toBe(R(555));
    expect(b.sgstPaise).toBe(R(555));
    expect(b.invoiceTotalPaise).toBe(R(38110));
    expect(b.oldGoldPaise).toBe(R(11700));
    expect(b.payablePaise).toBe(R(26410));
    expect(b.roundOffPaise).toBe(0);
    expect(b.error).toBeNull();
  });

  it("₹500 off after GST lowers the final amount by ₹500", () => {
    const without = computeBill(base);
    const withDiscount = computeBill({ ...base, discountMode: "after_gst", discountPaise: R(500) });
    expect(without.payablePaise - withDiscount.payablePaise).toBe(R(500));
    expect(withDiscount.discountPaise).toBe(R(485.44));
    expect(withDiscount.taxablePaise).toBe(R(37014.56));
    expect(withDiscount.gstPaise).toBe(R(1110.44));
  });

  it("estimate has no GST", () => {
    const b = computeBill({ ...base, type: "estimate" });
    expect(b.gstPaise).toBe(0);
    expect(b.payablePaise).toBe(R(37500));
  });

  it("uses IGST for another state", () => {
    const b = computeBill({ ...base, interState: true });
    expect(b.igstPaise).toBe(R(1125));
    expect(b.cgstPaise + b.sgstPaise).toBe(0);
    expect(b.invoiceTotalPaise).toBe(R(38625));
    expect(b.payablePaise).toBe(R(38625));
  });

  it("rounds the amount to pay to the rupee", () => {
    // 5.015 g × ₹7,010 = 35,155.15; making ₹500/g = 2,507.50 → 37,662.65; GST 1,129.88 → 38,792.53
    const b = computeBill({ ...base, lines: [{ ...ring, netWtMg: 5015, ratePerGramPaise: R(7010) }] });
    expect(b.invoiceTotalPaise).toBe(R(38792.53));
    expect(b.roundOffPaise).toBe(47);
    expect(b.payablePaise).toBe(R(38793));
  });

  it("adds up several lines", () => {
    const chain = { ...ring, netWtMg: 12480, makingType: "percent" as const, makingValue: 1000, stonePaise: R(250) };
    const b = computeBill({ ...base, lines: [ring, chain] });
    // chain: 12.48 g × 7000 = 87,360 + 10% = 8,736 + 250 stone = 96,346
    expect(b.lines[1].lineTotalPaise).toBe(R(96346));
    expect(b.subtotalPaise).toBe(R(37500 + 96346));
  });

  it("flags problems instead of saving a wrong bill", () => {
    expect(computeBill({ ...base, discountPaise: R(99999) }).error).toMatch(/Discount/);
    expect(computeBill({ ...base, oldGold: [{ grossWtMg: 10000, lessBp: 0, ratePerGramPaise: R(6500) }] }).error).toMatch(/Old gold/);
    expect(computeBill({ ...base, lines: [] }).error).toMatch(/at least one/);
  });
});

describe("amount in words", () => {
  it("uses lakh and crore", () => {
    expect(numberToIndianWords(0)).toBe("Zero");
    expect(numberToIndianWords(38110)).toBe("Thirty-Eight Thousand One Hundred Ten");
    expect(numberToIndianWords(125000)).toBe("One Lakh Twenty-Five Thousand");
    expect(numberToIndianWords(10000000)).toBe("One Crore");
    expect(numberToIndianWords(123456789)).toBe("Twelve Crore Thirty-Four Lakh Fifty-Six Thousand Seven Hundred Eighty-Nine");
  });
  it("adds rupees and paise", () => {
    expect(amountInWords(R(26410))).toBe("Rupees Twenty-Six Thousand Four Hundred Ten Only");
    expect(amountInWords(R(1.5))).toBe("Rupees One and Fifty Paise Only");
  });
});

describe("silver per kg", () => {
  it("values silver with a per-kg rate", () => {
    // 250.5 g at ₹95,000/kg = ₹23,797.50
    expect(metalValue(250500, R(95000), 1_000_000)).toBe(R(23797.5));
    // 1 g at ₹95,123/kg = ₹95.123 → ₹95.12
    expect(metalValue(1000, R(95123), 1_000_000)).toBe(R(95.12));
  });
  it("prices a silver line and old silver per kg", () => {
    const line = priceLine({ netWtMg: 100000, ratePerGramPaise: R(95000), rateUnitMg: 1_000_000, makingType: "per_gram", makingValue: R(10), stonePaise: 0, otherPaise: 0 });
    expect(line.metalValuePaise).toBe(R(9500)); // 100 g
    expect(line.makingPaise).toBe(R(1000)); // making stays per gram
    expect(oldGoldValue({ grossWtMg: 500000, lessBp: 500, ratePerGramPaise: R(90000), rateUnitMg: 1_000_000 }).valuePaise).toBe(R(42750)); // 475 g
  });
});
