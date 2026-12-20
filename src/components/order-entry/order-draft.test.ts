import { describe, expect, it } from "vitest";
import type { Customer, Product } from "@/types/domain";
import { createInitialDraft, draftReducer, evaluateDraft, parseAmount, type OrderDraft } from "./order-draft";

const products: Product[] = [
  { id: 1, sku: "ELEC-HP-001", title: "Headphones", unitPrice: 2500, stock: 10 },
  { id: 2, sku: "ELEC-PB-002", title: "Power Bank", unitPrice: 1850, stock: 5 },
  { id: 3, sku: "ELEC-SW-003", title: "Smart Watch", unitPrice: 4200, stock: 2 },
  { id: 5, sku: "ACC-MS-005", title: "Mouse", unitPrice: 750, stock: 0 },
];
const productsById = new Map(products.map((product) => [product.id, product]));

const customer: Customer = {
  id: 7,
  name: "New Customer",
  phone: "01911000003",
  address: "Road 3, Gulshan 1, Dhaka",
  createdAt: "2026-01-01T00:00:00.000Z",
};

function fillDraft(): OrderDraft {
  let draft = createInitialDraft();
  draft = draftReducer(draft, { type: "setLineProduct", key: 1, productId: 1 });
  draft = draftReducer(draft, { type: "setLineQuantity", key: 1, quantity: "2" });
  draft = draftReducer(draft, { type: "addLine" });
  draft = draftReducer(draft, { type: "setLineProduct", key: 2, productId: 2 });
  draft = draftReducer(draft, { type: "setPaymentStatus", status: "PARTIAL" });
  draft = draftReducer(draft, { type: "setPaidAmount", value: "1000" });
  draft = draftReducer(draft, { type: "setPaymentMethod", method: "BKASH" });
  return draft;
}

describe("draftReducer", () => {
  it("selecting a newly created customer preserves every other field", () => {
    const before = fillDraft();
    const after = draftReducer(before, { type: "selectCustomer", customer });

    expect(after.customer).toEqual(customer);
    expect(after.lines).toBe(before.lines);
    expect(after.paymentStatus).toBe("PARTIAL");
    expect(after.paidAmount).toBe("1000");
    expect(after.paymentMethod).toBe("BKASH");
  });

  it("adds lines with unique keys and keeps one row when the last is removed", () => {
    let draft = draftReducer(createInitialDraft(), { type: "addLine" });
    expect(draft.lines.map((line) => line.key)).toEqual([1, 2]);

    draft = draftReducer(draft, { type: "removeLine", key: 1 });
    draft = draftReducer(draft, { type: "removeLine", key: 2 });
    expect(draft.lines).toHaveLength(1);
    expect(draft.lines[0].productId).toBeNull();
    expect(draft.lines[0].key).toBe(3);
  });
});

describe("evaluateDraft", () => {
  it("computes subtotals, totals and the partial settlement", () => {
    const draft = draftReducer(fillDraft(), { type: "selectCustomer", customer });
    const result = evaluateDraft(draft, productsById);

    expect(result.lines.map((line) => line.lineTotal)).toEqual([5000, 1850]);
    expect(result.totalAmount).toBe(6850);
    expect(result.totalQuantity).toBe(3);
    expect(result.settlement).toEqual({ ok: true, paidAmount: 1000, dueAmount: 5850 });
    expect(result.blockers).toEqual([]);
    expect(result.payload).toEqual({
      customerId: 7,
      items: [
        { productId: 1, quantity: 2 },
        { productId: 2, quantity: 1 },
      ],
      paymentStatus: "PARTIAL",
      paymentMethod: "BKASH",
      paidAmount: 1000,
    });
  });

  it("blocks quantities above available stock", () => {
    let draft = draftReducer(createInitialDraft(), { type: "selectCustomer", customer });
    draft = draftReducer(draft, { type: "setLineProduct", key: 1, productId: 3 });
    draft = draftReducer(draft, { type: "setLineQuantity", key: 1, quantity: "3" });
    const result = evaluateDraft(draft, productsById);

    expect(result.lines[0].issue).toBe("exceeds-stock");
    expect(result.lines[0].message).toBe("Only 2 in stock.");
    expect(result.payload).toBeNull();
  });

  it("blocks out-of-stock products and non-integer quantities", () => {
    let draft = draftReducer(createInitialDraft(), { type: "selectCustomer", customer });
    draft = draftReducer(draft, { type: "setLineProduct", key: 1, productId: 5 });
    expect(evaluateDraft(draft, productsById).lines[0].issue).toBe("out-of-stock");

    draft = draftReducer(draft, { type: "setLineProduct", key: 1, productId: 1 });
    draft = draftReducer(draft, { type: "setLineQuantity", key: 1, quantity: "1.5" });
    expect(evaluateDraft(draft, productsById).lines[0].issue).toBe("invalid-quantity");
  });

  it("Full Pay and Due derive paid/due from the total", () => {
    let draft = draftReducer(createInitialDraft(), { type: "selectCustomer", customer });
    draft = draftReducer(draft, { type: "setLineProduct", key: 1, productId: 2 });

    expect(evaluateDraft(draft, productsById).settlement).toEqual({ ok: true, paidAmount: 1850, dueAmount: 0 });

    draft = draftReducer(draft, { type: "setPaymentStatus", status: "DUE" });
    expect(evaluateDraft(draft, productsById).settlement).toEqual({ ok: true, paidAmount: 0, dueAmount: 1850 });
  });

  it("requires a customer before the order can be placed", () => {
    const result = evaluateDraft(fillDraft(), productsById);
    expect(result.blockers).toContain("Select or create a customer.");
    expect(result.payload).toBeNull();
  });
});

describe("parseAmount", () => {
  it("accepts up to two decimals", () => {
    expect(parseAmount("1000")).toBe(1000);
    expect(parseAmount("1000.5")).toBe(1000.5);
    expect(parseAmount("1000.555")).toBeNull();
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("-5")).toBeNull();
  });
});
