import { describe, expect, it } from "vitest";
import { calculateLineTotal, calculateOrderTotal, settle } from "./settlement";

describe("line and order totals", () => {
  it("multiplies unit price by quantity", () => {
    expect(calculateLineTotal({ unitPrice: 2500, quantity: 3 })).toBe(7500);
  });

  it("avoids floating point drift", () => {
    // 0.1 * 3 === 0.30000000000000004 in plain JS
    expect(calculateLineTotal({ unitPrice: 0.1, quantity: 3 })).toBe(0.3);
    expect(
      calculateOrderTotal([
        { unitPrice: 0.1, quantity: 1 },
        { unitPrice: 0.2, quantity: 1 },
      ]),
    ).toBe(0.3);
  });

  it("sums all line subtotals", () => {
    expect(
      calculateOrderTotal([
        { unitPrice: 2500, quantity: 2 },
        { unitPrice: 1850, quantity: 1 },
        { unitPrice: 350.5, quantity: 4 },
      ]),
    ).toBe(8252);
  });
});

describe("settle()", () => {
  it("Full Pay: paid = total, due = 0", () => {
    expect(settle({ totalAmount: 6850, paymentStatus: "PAID" })).toEqual({
      ok: true,
      paidAmount: 6850,
      dueAmount: 0,
    });
  });

  it("Full Pay rejects a paid amount different from the total", () => {
    expect(settle({ totalAmount: 6850, paymentStatus: "PAID", paidAmount: 6000 }).ok).toBe(false);
  });

  it("Due/Unpaid: paid = 0, due = total", () => {
    expect(settle({ totalAmount: 6850, paymentStatus: "DUE", paidAmount: 0 })).toEqual({
      ok: true,
      paidAmount: 0,
      dueAmount: 6850,
    });
  });

  it("Due/Unpaid rejects any payment", () => {
    expect(settle({ totalAmount: 6850, paymentStatus: "DUE", paidAmount: 100 }).ok).toBe(false);
  });

  it("Partial: due = total - paid", () => {
    expect(settle({ totalAmount: 6850, paymentStatus: "PARTIAL", paidAmount: 2000.25 })).toEqual({
      ok: true,
      paidAmount: 2000.25,
      dueAmount: 4849.75,
    });
  });

  it.each([0, 6850, 7000, -5])("Partial rejects paid amount %s (must be 0 < paid < total)", (paid) => {
    expect(settle({ totalAmount: 6850, paymentStatus: "PARTIAL", paidAmount: paid }).ok).toBe(false);
  });

  it("Partial requires a paid amount", () => {
    expect(settle({ totalAmount: 6850, paymentStatus: "PARTIAL" }).ok).toBe(false);
  });

  it("rejects more than two decimal places", () => {
    expect(settle({ totalAmount: 100, paymentStatus: "PARTIAL", paidAmount: 10.005 }).ok).toBe(false);
  });

  it("rejects a zero total", () => {
    expect(settle({ totalAmount: 0, paymentStatus: "DUE" }).ok).toBe(false);
  });
});
