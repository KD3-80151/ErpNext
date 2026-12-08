import { describe, expect, it } from "vitest";
import { customPurityBp, customPurityCode, getCustomPurities, isValidPurity, purityOptions, rateFor } from "./purity";

const rates = { "gold:24K": 1330000, "gold:22K": 1218300, "silver:999": 16100000 };

describe("purities and rates", () => {
  it("reads and writes percent purities", () => {
    expect(customPurityBp("60%")).toBe(6000);
    expect(customPurityBp("58.5%")).toBe(5850);
    expect(customPurityBp("100%")).toBeNull();
    expect(customPurityBp("22K")).toBeNull();
    expect(customPurityCode(6000)).toBe("60%");
    expect(customPurityCode(5850)).toBe("58.5%");
  });
  it("lists the shop's own gold purities", () => {
    expect(getCustomPurities({ customPurities: [5850, 6000, -1, "x"] })).toEqual(["60%", "58.5%"]);
    expect(getCustomPurities(null)).toEqual([]);
    expect(purityOptions("gold", ["60%"])).toEqual(["24K", "22K", "18K", "14K", "60%"]);
    expect(purityOptions("silver", ["60%"])).toEqual(["999", "925"]);
    expect(isValidPurity("gold", "60%")).toBe(true);
    expect(isValidPurity("silver", "60%")).toBe(false);
  });
  it("uses saved rates, and works out 14K and own purities from 24K", () => {
    expect(rateFor(rates, "gold", "22K")).toBe(1218300);
    expect(rateFor(rates, "gold", "60%")).toBe(798000); // 60% of ₹13,300 = ₹7,980
    expect(rateFor(rates, "gold", "14K")).toBe(778050); // 58.5%
    expect(rateFor(rates, "gold", "18K")).toBeUndefined(); // not saved today
    expect(rateFor(rates, "silver", "999")).toBe(16100000); // per kg
    expect(rateFor({}, "gold", "60%")).toBeUndefined();
  });
});
