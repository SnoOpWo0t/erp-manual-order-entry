/**
 * Idempotent seed: inserts sample products and customers, skipping rows
 * whose SKU / phone already exist. Use `npm run db:reset` for a clean slate.
 */
import type { Client } from "pg";
import { run } from "./shared";

interface SeedProduct {
  sku: string;
  title: string;
  unitPrice: number;
  stock: number;
}

interface SeedCustomer {
  name: string;
  phone: string;
  address: string;
}

const PRODUCTS: SeedProduct[] = [
  { sku: "ELEC-HP-001", title: "Wireless Bluetooth Headphones", unitPrice: 2500, stock: 10 },
  { sku: "ELEC-PB-002", title: "20000mAh Power Bank", unitPrice: 1850, stock: 5 },
  { sku: "ELEC-SW-003", title: "Smart Watch Series 5", unitPrice: 4200, stock: 2 },
  { sku: "ACC-CB-004", title: "USB-C Fast Charging Cable", unitPrice: 350, stock: 25 },
  { sku: "ACC-MS-005", title: "Wireless Optical Mouse", unitPrice: 750, stock: 0 },
];

const CUSTOMERS: SeedCustomer[] = [
  {
    name: "Rahim Uddin",
    phone: "01711000001",
    address: "House 12, Road 5, Mohakhali DOHS, Dhaka 1206",
  },
  {
    name: "Nusrat Jahan",
    phone: "01811000002",
    address: "Flat 4B, House 27, Road 11, Banani, Dhaka 1213",
  },
];

export async function seed(client: Client): Promise<void> {
  await client.query("BEGIN");
  try {
    for (const product of PRODUCTS) {
      await client.query(
        `INSERT INTO products (sku, title, unit_price, stock)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (sku) DO NOTHING`,
        [product.sku, product.title, product.unitPrice, product.stock],
      );
    }
    for (const customer of CUSTOMERS) {
      await client.query(
        `INSERT INTO customers (name, phone, address)
         VALUES ($1, $2, $3)
         ON CONFLICT (phone) DO NOTHING`,
        [customer.name, customer.phone, customer.address],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
  console.log(`✔ seeded ${PRODUCTS.length} products and ${CUSTOMERS.length} customers`);
}

if (require.main === module) {
  void run(seed);
}
