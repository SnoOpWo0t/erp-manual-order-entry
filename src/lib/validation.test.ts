import { describe, expect, it } from "vitest";
import {
  createCustomerSchema,
  createOrderSchema,
  orderListQuerySchema,
  toFieldErrors,
} from "./validation";

const validOrder = {
  customerId: 1,
  items: [
    { productId: 1, quantity: 2 },
    { productId: 2, quantity: 1 },
  ],
  paymentStatus: "PARTIAL",
  paymentMethod: "BKASH",
  paidAmount: 1000,
};

describe("createOrderSchema", () => {
  it("accepts a valid order", () => {
    expect(createOrderSchema.safeParse(validOrder).success).toBe(true);
  });

  it("requires at least one line item", () => {
    const result = createOrderSchema.safeParse({ ...validOrder, items: [] });
    expect(result.success).toBe(false);
  });

  it.each([0, -1, 1.5])("rejects quantity %s", (quantity) => {
    const result = createOrderSchema.safeParse({
      ...validOrder,
      items: [{ productId: 1, quantity }],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(toFieldErrors(result.error)).toHaveProperty(["items.0.quantity"]);
    }
  });

  it("rejects the same product on two lines", () => {
    const result = createOrderSchema.safeParse({
      ...validOrder,
      items: [
        { productId: 1, quantity: 1 },
        { productId: 1, quantity: 2 },
      ],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(toFieldErrors(result.error)).toHaveProperty(["items.1.productId"]);
    }
  });

  it("requires paidAmount for partial payments", () => {
    const result = createOrderSchema.safeParse({ ...validOrder, paidAmount: undefined });
    expect(result.success).toBe(false);
  });

  it("rejects unknown payment methods", () => {
    const result = createOrderSchema.safeParse({ ...validOrder, paymentMethod: "CRYPTO" });
    expect(result.success).toBe(false);
  });
});

describe("createCustomerSchema", () => {
  it("normalises the phone number and trims text", () => {
    const result = createCustomerSchema.parse({
      name: "  Karim Ahmed ",
      phone: "+880 1911-000003",
      address: " Road 3, Gulshan 1 ",
    });
    expect(result).toEqual({
      name: "Karim Ahmed",
      phone: "01911000003",
      address: "Road 3, Gulshan 1",
    });
  });
});

describe("orderListQuerySchema", () => {
  it("strips a leading # from the search term", () => {
    expect(orderListQuerySchema.parse({ search: "#ORD-1001" }).search).toBe("ORD-1001");
  });

  it("treats ALL / empty status as no filter and is case-insensitive", () => {
    expect(orderListQuerySchema.parse({ paymentStatus: "ALL" }).paymentStatus).toBeUndefined();
    expect(orderListQuerySchema.parse({ paymentStatus: "" }).paymentStatus).toBeUndefined();
    expect(orderListQuerySchema.parse({ paymentStatus: "partial" }).paymentStatus).toBe("PARTIAL");
  });

  it("rejects unknown statuses", () => {
    expect(orderListQuerySchema.safeParse({ paymentStatus: "REFUNDED" }).success).toBe(false);
  });
});
