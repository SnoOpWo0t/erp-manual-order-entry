import { z } from "zod";
import { MAX_ORDER_LINES, PAYMENT_METHODS, PAYMENT_STATUSES } from "./constants";
import { isValidLocalMobile, normalizePhone } from "./phone";

/**
 * Request schemas shared by the API (authoritative validation) and the UI
 * (instant feedback). Never trust the client: every route re-validates.
 */

export const customerSearchQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .max(100, "Search term is too long.")
    .optional()
    .transform((value) => (value ? value : undefined)),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const createCustomerSchema = z.object({
  name: z
    .string({ error: "Name is required." })
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(120, "Name must be at most 120 characters."),
  phone: z
    .string({ error: "Phone number is required." })
    .transform(normalizePhone)
    .refine((phone) => phone.length > 0, "Phone number is required.")
    .refine(
      (phone) => phone.length === 0 || isValidLocalMobile(phone),
      "Enter a valid Bangladeshi mobile number, e.g. 01711000001.",
    ),
  address: z
    .string({ error: "Delivery address is required." })
    .trim()
    .min(5, "Delivery address must be at least 5 characters.")
    .max(500, "Delivery address must be at most 500 characters."),
});

export type CreateCustomerInput = z.input<typeof createCustomerSchema>;
export type CreateCustomerData = z.output<typeof createCustomerSchema>;

const orderLineSchema = z.object({
  productId: z.int("Select a product.").positive("Select a product."),
  quantity: z
    .int("Quantity must be a whole number.")
    .positive("Quantity must be at least 1.")
    .max(100_000, "Quantity is too large."),
});

export const createOrderSchema = z
  .object({
    customerId: z.int("Select a customer.").positive("Select a customer."),
    items: z
      .array(orderLineSchema, { error: "Add at least one product." })
      .min(1, "Add at least one product.")
      .max(MAX_ORDER_LINES, `An order can have at most ${MAX_ORDER_LINES} lines.`),
    paymentStatus: z.enum(PAYMENT_STATUSES, { error: "Select a payment status." }),
    paymentMethod: z.enum(PAYMENT_METHODS, { error: "Select a settlement account." }),
    paidAmount: z.number("Paid amount must be a number.").nonnegative().nullish(),
  })
  .superRefine((order, ctx) => {
    const seen = new Set<number>();
    order.items.forEach((item, index) => {
      if (seen.has(item.productId)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "productId"],
          message: "This product is already in the order. Update its quantity instead.",
        });
      }
      seen.add(item.productId);
    });
    if (order.paymentStatus === "PARTIAL" && (order.paidAmount === null || order.paidAmount === undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["paidAmount"],
        message: "Enter the amount paid for a partial payment.",
      });
    }
  });

export type CreateOrderInput = z.input<typeof createOrderSchema>;
export type CreateOrderData = z.output<typeof createOrderSchema>;

export const orderListQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .max(100, "Search term is too long.")
    .optional()
    // "#ORD-1001" → "ORD-1001"
    .transform((value) => value?.replace(/^#/, "").trim() || undefined),
  paymentStatus: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .transform((value) => (value && value !== "ALL" ? value : undefined))
    .pipe(z.enum(PAYMENT_STATUSES, { error: "Unknown payment status." }).optional()),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});

/** Convert zod issues into a flat `{ "items.0.quantity": ["..."] }` map. */
export function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join(".") : "_root";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fieldErrors;
}
