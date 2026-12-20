import { describe, expect, it } from "vitest";
import { formatPhone, isValidLocalMobile, normalizePhone, phoneSearchDigits } from "./phone";

describe("normalizePhone()", () => {
  it.each([
    ["01711000001", "01711000001"],
    ["+8801711000001", "01711000001"],
    ["8801711000001", "01711000001"],
    [" +880 1711-000001 ", "01711000001"],
    ["(017) 11.000.001", "01711000001"],
  ])("%s → %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });
});

describe("isValidLocalMobile()", () => {
  it("accepts 11-digit BD mobile numbers", () => {
    expect(isValidLocalMobile("01711000001")).toBe(true);
    expect(isValidLocalMobile("01311000001")).toBe(true);
  });

  it.each(["0171100000", "017110000012", "01211000001", "11711000001", "0171100000a"])(
    "rejects %s",
    (phone) => {
      expect(isValidLocalMobile(phone)).toBe(false);
    },
  );
});

describe("phoneSearchDigits()", () => {
  it("extracts digits from phone-like terms", () => {
    expect(phoneSearchDigits("1711")).toBe("1711");
    expect(phoneSearchDigits("+880 1711")).toBe("01711");
  });

  it("ignores terms containing letters", () => {
    expect(phoneSearchDigits("Rahim")).toBe("");
    expect(phoneSearchDigits("ORD-1001")).toBe("");
  });
});

describe("formatPhone()", () => {
  it("adds a separator for readability", () => {
    expect(formatPhone("01711000001")).toBe("01711-000001");
  });
});
