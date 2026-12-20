import "server-only";
import type { PoolClient } from "pg";
import { query, withTransaction } from "@/lib/db";
import { toDecimalString, toPoisha, fromPoisha } from "@/lib/money";
import { phoneSearchDigits } from "@/lib/phone";
import { settle } from "@/lib/settlement";
import type { CreateOrderData } from "@/lib/validation";
import type { StockIssue } from "@/types/api";
import type {
  Order,
  OrderItem,
  OrderListItem,
  OrderSource,
  PaymentMethod,
  PaymentStatus,
} from "@/types/domain";
import { ApiError } from "./http";
import { containsPattern, toNumber } from "./sql";

// ---------------------------------------------------------------------------
// Create order
// ---------------------------------------------------------------------------

interface LockedProductRow {
  id: number;
  sku: string;
  title: string;
  unit_price: string;
  stock: number;
}

interface InsertedOrderRow {
  id: number;
  order_code: string;
  source: OrderSource;
  created_at: Date;
}

async function findCustomer(client: PoolClient, customerId: number) {
  const { rows } = await client.query<{ id: number; name: string; phone: string }>(
    "SELECT id, name, phone FROM customers WHERE id = $1",
    [customerId],
  );
  if (rows.length === 0) {
    throw new ApiError(404, "NOT_FOUND", "The selected customer no longer exists.", {
      fieldErrors: { customerId: ["Customer not found."] },
    });
  }
  return rows[0];
}

/**
 * Lock the ordered product rows (FOR UPDATE, in id order to avoid deadlocks)
 * so concurrent orders for the same product are serialised and the stock we
 * validate is the stock we deduct.
 */
async function lockProducts(client: PoolClient, productIds: number[]) {
  const { rows } = await client.query<LockedProductRow>(
    `SELECT id, sku, title, unit_price, stock
       FROM products
      WHERE id = ANY($1::int[])
      ORDER BY id
        FOR UPDATE`,
    [productIds],
  );
  return new Map(rows.map((row) => [row.id, row]));
}

/**
 * POST /api/orders business logic. Everything happens in one transaction:
 * validate customer → lock products → check stock → compute totals and
 * settlement → deduct stock → insert order + line items.
 * Any failure rolls the whole order back, so stock is never partially deducted.
 */
export async function createOrder(input: CreateOrderData): Promise<Order> {
  return withTransaction(async (client) => {
    const customer = await findCustomer(client, input.customerId);
    const products = await lockProducts(
      client,
      input.items.map((item) => item.productId),
    );

    // 1. Every product must exist.
    const lines: { quantity: number; product: LockedProductRow }[] = [];
    const missing: Record<string, string[]> = {};
    input.items.forEach((item, index) => {
      const product = products.get(item.productId);
      if (product) lines.push({ quantity: item.quantity, product });
      else missing[`items.${index}.productId`] = ["This product no longer exists."];
    });
    if (Object.keys(missing).length > 0) {
      throw new ApiError(404, "NOT_FOUND", "One or more products could not be found.", {
        fieldErrors: missing,
      });
    }

    // 2. Requested quantity must not exceed the (locked) available stock.
    const stockIssues: StockIssue[] = [];
    const stockFieldErrors: Record<string, string[]> = {};
    lines.forEach((item, index) => {
      const { product } = item;
      if (item.quantity > product.stock) {
        stockIssues.push({
          productId: product.id,
          title: product.title,
          requested: item.quantity,
          available: product.stock,
        });
        stockFieldErrors[`items.${index}.quantity`] = [
          product.stock === 0 ? "Out of stock." : `Only ${product.stock} in stock.`,
        ];
      }
    });
    if (stockIssues.length > 0) {
      throw new ApiError(409, "INSUFFICIENT_STOCK", "Not enough stock for some items.", {
        stockIssues,
        fieldErrors: stockFieldErrors,
      });
    }

    // 3. Price lines from the database (never trust client prices).
    const items: OrderItem[] = lines.map(({ quantity, product }) => {
      const unitPoisha = toPoisha(toNumber(product.unit_price));
      return {
        productId: product.id,
        sku: product.sku,
        title: product.title,
        unitPrice: fromPoisha(unitPoisha),
        quantity,
        lineTotal: fromPoisha(unitPoisha * quantity),
      };
    });
    const totalPoisha = items.reduce((sum, item) => sum + toPoisha(item.lineTotal), 0);
    const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);

    // 4. Enforce the settlement rules against the server-side total.
    const settlement = settle({
      totalAmount: fromPoisha(totalPoisha),
      paymentStatus: input.paymentStatus,
      paidAmount: input.paidAmount,
    });
    if (!settlement.ok) {
      throw new ApiError(400, "VALIDATION_ERROR", settlement.error, {
        fieldErrors: { paidAmount: [settlement.error] },
      });
    }

    // 5. Deduct inventory in one statement (products_stock_check guards < 0).
    await client.query(
      `UPDATE products AS p
          SET stock = p.stock - v.quantity,
              updated_at = now()
         FROM unnest($1::int[], $2::int[]) AS v(product_id, quantity)
        WHERE p.id = v.product_id`,
      [items.map((item) => item.productId), items.map((item) => item.quantity)],
    );

    // 6. Persist the order header and its line items.
    const {
      rows: [order],
    } = await client.query<InsertedOrderRow>(
      `INSERT INTO orders (customer_id, total_quantity, total_amount, payment_status,
                           payment_method, paid_amount, due_amount)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, order_code, source, created_at`,
      [
        customer.id,
        totalQuantity,
        toDecimalString(totalPoisha),
        input.paymentStatus,
        input.paymentMethod,
        toDecimalString(toPoisha(settlement.paidAmount)),
        toDecimalString(toPoisha(settlement.dueAmount)),
      ],
    );

    await client.query(
      `INSERT INTO order_items (order_id, product_id, line_no, product_sku, product_title,
                                unit_price, quantity, line_total)
       SELECT $1, v.product_id, v.line_no, v.sku, v.title, v.unit_price, v.quantity, v.line_total
         FROM unnest($2::int[], $3::int[], $4::text[], $5::text[], $6::numeric[], $7::int[], $8::numeric[])
           AS v(product_id, line_no, sku, title, unit_price, quantity, line_total)`,
      [
        order.id,
        items.map((item) => item.productId),
        items.map((_, index) => index + 1),
        items.map((item) => item.sku),
        items.map((item) => item.title),
        items.map((item) => toDecimalString(toPoisha(item.unitPrice))),
        items.map((item) => item.quantity),
        items.map((item) => toDecimalString(toPoisha(item.lineTotal))),
      ],
    );

    return {
      id: order.id,
      orderCode: order.order_code,
      source: order.source,
      customer,
      items,
      totalQuantity,
      totalAmount: fromPoisha(totalPoisha),
      paymentStatus: input.paymentStatus,
      paymentMethod: input.paymentMethod,
      paidAmount: settlement.paidAmount,
      dueAmount: settlement.dueAmount,
      createdAt: order.created_at.toISOString(),
    };
  });
}

// ---------------------------------------------------------------------------
// List orders
// ---------------------------------------------------------------------------

export interface ListOrdersFilter {
  search?: string;
  paymentStatus?: PaymentStatus;
  limit: number;
}

interface OrderListRow {
  id: number;
  order_code: string;
  source: OrderSource;
  total_quantity: number;
  total_amount: string;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  paid_amount: string;
  due_amount: string;
  created_at: Date;
  customer_id: number;
  customer_name: string;
  customer_phone: string;
  primary_item_title: string;
  line_count: number;
}

/**
 * Unified order listing, newest first. `search` matches the order code,
 * customer name or customer phone; `paymentStatus` filters exactly.
 */
export async function listOrders({ search, paymentStatus, limit }: ListOrdersFilter): Promise<OrderListItem[]> {
  const textPattern = search ? containsPattern(search) : null;
  const digits = search ? phoneSearchDigits(search) : "";
  const phonePattern = digits ? containsPattern(digits) : null;

  const rows = await query<OrderListRow>(
    `SELECT o.id, o.order_code, o.source, o.total_quantity, o.total_amount,
            o.payment_status, o.payment_method, o.paid_amount, o.due_amount, o.created_at,
            c.id AS customer_id, c.name AS customer_name, c.phone AS customer_phone,
            li.primary_item_title, li.line_count
       FROM orders o
       JOIN customers c ON c.id = o.customer_id
       JOIN LATERAL (
              SELECT (array_agg(oi.product_title ORDER BY oi.line_no))[1] AS primary_item_title,
                     count(*)::int AS line_count
                FROM order_items oi
               WHERE oi.order_id = o.id
            ) li ON true
      WHERE ($1::payment_status IS NULL OR o.payment_status = $1)
        AND (
              $2::text IS NULL
              OR o.order_code ILIKE $2 ESCAPE '\\'
              OR c.name ILIKE $2 ESCAPE '\\'
              OR ($3::text IS NOT NULL AND c.phone LIKE $3 ESCAPE '\\')
            )
      ORDER BY o.created_at DESC, o.id DESC
      LIMIT $4`,
    [paymentStatus ?? null, textPattern, phonePattern, limit],
  );

  return rows.map((row) => ({
    id: row.id,
    orderCode: row.order_code,
    source: row.source,
    customer: { id: row.customer_id, name: row.customer_name, phone: row.customer_phone },
    primaryItemTitle: row.primary_item_title,
    lineCount: row.line_count,
    totalQuantity: row.total_quantity,
    totalAmount: toNumber(row.total_amount),
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    paidAmount: toNumber(row.paid_amount),
    dueAmount: toNumber(row.due_amount),
    createdAt: row.created_at.toISOString(),
  }));
}
