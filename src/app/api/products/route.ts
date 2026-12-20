import { connection } from "next/server";
import { ok, withErrorHandling } from "@/server/http";
import { listProducts } from "@/server/products";

/** GET /api/products — every product with its current stock level. */
export const GET = withErrorHandling(async () => {
  // Stock changes with every order: always read at request time, never prerender.
  await connection();
  return ok(await listProducts());
});
