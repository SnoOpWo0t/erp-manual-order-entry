import { z } from "zod";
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

/** Convert zod issues into a flat `{ "items.0.quantity": ["..."] }` map. */
export function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.map(String).join(".") : "_root";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  return fieldErrors;
}
