import { describe, expect, it } from "vitest";
import { formatBDT, hasAtMostTwoDecimals, toDecimalString, toPoisha } from "./money";

describe("money helpers", () => {
  it("converts to integer poisha", () => {
    expect(toPoisha(19.99)).toBe(1999);
    expect(toPoisha(0.1 + 0.2)).toBe(30);
  });

  it("formats NUMERIC parameters with two decimals", () => {
    expect(toDecimalString(685000)).toBe("6850.00");
    expect(toDecimalString(5)).toBe("0.05");
  });

  it("detects more than two decimals", () => {
    expect(hasAtMostTwoDecimals(10.25)).toBe(true);
    expect(hasAtMostTwoDecimals(10.255)).toBe(false);
  });

  it("formats BDT with lakh grouping", () => {
    expect(formatBDT(1234567.5)).toBe("৳12,34,567.50");
    expect(formatBDT(0)).toBe("৳0.00");
  });
});
