import "server-only";
import { query } from "@/lib/db";
import type { Product } from "@/types/domain";
import { toNumber } from "./sql";

interface ProductRow {
  id: number;
  sku: string;
  title: string;
  unit_price: string;
  stock: number;
}

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    sku: row.sku,
    title: row.title,
    unitPrice: toNumber(row.unit_price),
    stock: row.stock,
  };
}

/** All products with their live stock level (out-of-stock items included). */
export async function listProducts(): Promise<Product[]> {
  const rows = await query<ProductRow>(
    `SELECT id, sku, title, unit_price, stock
       FROM products
      ORDER BY title, id`,
  );
  return rows.map(toProduct);
}
