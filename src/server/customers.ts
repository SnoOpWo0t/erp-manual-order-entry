import "server-only";
import { query } from "@/lib/db";
import { phoneSearchDigits } from "@/lib/phone";
import type { CreateCustomerData } from "@/lib/validation";
import type { Customer } from "@/types/domain";
import { ApiError } from "./http";
import { containsPattern } from "./sql";

interface CustomerRow {
  id: number;
  name: string;
  phone: string;
  address: string;
  created_at: Date;
}

const CUSTOMER_COLUMNS = "id, name, phone, address, created_at";

function toCustomer(row: CustomerRow): Customer {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    address: row.address,
    createdAt: row.created_at.toISOString(),
  };
}

/**
 * Search customers by (partial, case-insensitive) name or phone number.
 * Without a search term the first `limit` customers alphabetically are returned.
 */
export async function searchCustomers(search: string | undefined, limit: number): Promise<Customer[]> {
  const namePattern = search ? containsPattern(search) : null;
  const digits = search ? phoneSearchDigits(search) : "";
  const phonePattern = digits ? containsPattern(digits) : null;

  const rows = await query<CustomerRow>(
    `SELECT ${CUSTOMER_COLUMNS}
       FROM customers
      WHERE $1::text IS NULL
         OR name ILIKE $1 ESCAPE '\\'
         OR ($2::text IS NOT NULL AND phone LIKE $2 ESCAPE '\\')
      ORDER BY lower(name), id
      LIMIT $3`,
    [namePattern, phonePattern, limit],
  );
  return rows.map(toCustomer);
}

export async function createCustomer(input: CreateCustomerData): Promise<Customer> {
  // The unique constraint is the source of truth (it is race-safe); this
  // pre-check only exists to return a friendly error in the common case.
  const existing = await query<{ id: number }>("SELECT id FROM customers WHERE phone = $1", [
    input.phone,
  ]);
  if (existing.length > 0) {
    throw new ApiError(409, "DUPLICATE_PHONE", "A customer with this phone number already exists.", {
      fieldErrors: { phone: ["This phone number is already registered."] },
    });
  }

  const [row] = await query<CustomerRow>(
    `INSERT INTO customers (name, phone, address)
     VALUES ($1, $2, $3)
     RETURNING ${CUSTOMER_COLUMNS}`,
    [input.name, input.phone, input.address],
  );
  return toCustomer(row);
}
