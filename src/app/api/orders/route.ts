import type { NextRequest } from "next/server";
import { createOrderSchema, orderListQuerySchema } from "@/lib/validation";
import { ok, parseOrThrow, readJson, withErrorHandling } from "@/server/http";
import { createOrder, listOrders } from "@/server/orders";

/** GET /api/orders?search=&paymentStatus=&limit= — unified order listing. */
export const GET = withErrorHandling(async (request: NextRequest) => {
  const params = request.nextUrl.searchParams;
  const filter = parseOrThrow(orderListQuerySchema, {
    search: params.get("search") ?? undefined,
    paymentStatus: params.get("paymentStatus") ?? undefined,
    limit: params.get("limit") ?? undefined,
  });
  return ok(await listOrders(filter));
});

/**
 * POST /api/orders — validate stock and payment rules, deduct inventory and
 * persist the order atomically. 201 on success; 400 / 404 / 409 otherwise.
 */
export const POST = withErrorHandling(async (request: NextRequest) => {
  const input = parseOrThrow(createOrderSchema, await readJson(request));
  return ok(await createOrder(input), 201);
});
