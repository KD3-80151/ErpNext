import { describe, expect, it } from "vitest";
import { billNumber, financialYear } from "./billing-config";

describe("bill numbers", () => {
  it("uses the April–March financial year", () => {
    expect(financialYear("2026-12-08")).toBe("2026-27");
    expect(financialYear("2027-03-31")).toBe("2026-27");
    expect(financialYear("2027-04-01")).toBe("2027-28");
    expect(financialYear("2099-04-01")).toBe("2099-00");
  });
  it("formats PREFIX/FY/0001", () => {
    expect(billNumber("INV", "2026-27", 1)).toBe("INV/2026-27/0001");
    expect(billNumber("RK", "2026-27", 12345)).toBe("RK/2026-27/12345");
  });
});
