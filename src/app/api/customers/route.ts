import type { NextRequest } from "next/server";
import { createCustomerSchema, customerSearchQuerySchema } from "@/lib/validation";
import { createCustomer, searchCustomers } from "@/server/customers";
import { ok, parseOrThrow, readJson, withErrorHandling } from "@/server/http";

/** GET /api/customers?search=&limit= — search by name or phone number. */
export const GET = withErrorHandling(async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  const { search, limit } = parseOrThrow(customerSearchQuerySchema, {
    search: params.get("search") ?? undefined,
    limit: params.get("limit") ?? undefined,
  });
  return ok(await searchCustomers(search, limit));
});

/** POST /api/customers — create a customer (409 if the phone already exists). */
export const POST = withErrorHandling(async (request: NextRequest) => {
  const input = parseOrThrow(createCustomerSchema, await readJson(request));
  return ok(await createCustomer(input), 201);
});
