# Order Desk: Manual Order Entry & Order Listing

A full-stack ERP module for keying in manual orders: select or create a customer, add multiple products against **live stock**, settle the payment (Full / Partial / Due), commit the order **atomically with inventory deduction**, and review every order in a searchable listing.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Next.js Route Handlers (Node.js) · PostgreSQL · `pg` · zod · Tailwind CSS v4 · Phosphor icons · Vitest

**New order (`/`)**: customer typeahead, multi-row items validated against live stock, settlement panel

![New order screen](docs/screenshots/new-order.png)

**All orders (`/orders`)**: unified listing with search and payment status filter

![All orders screen](docs/screenshots/orders.png)

<details>
<summary>Dark mode</summary>

![New order screen in dark mode](docs/screenshots/dark-mode.png)

</details>

<details>
<summary>"+ Create New Customer" modal (duplicate phone rejected with 409)</summary>

![Create customer modal](docs/screenshots/create-customer.png)

</details>

---

## Quick start

**Prerequisites:** Node.js ≥ 20.12 and PostgreSQL ≥ 13 (or Docker).

```bash
# 1. Install dependencies
npm install

# 2. Configure the environment
cp .env.example .env          # then edit DATABASE_URL if needed

# 3. Start PostgreSQL (skip if you already have one running)
docker compose up -d

# 4. Create the schema and load the seed data
npm run db:migrate
npm run db:seed               # or both at once: npm run db:setup

# 5. Run the app
npm run dev                   # http://localhost:3000
```

### Environment variables (`.env.example`)

| Variable | Example | Description |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://postgres@localhost:5432/erp_orders` | PostgreSQL connection string used by the app and the `db:*` scripts. Works as-is with `docker-compose.yml` (local, passwordless); add your password to the URL if your own server needs one |

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run db:migrate` | Apply pending SQL migrations from `db/migrations` (tracked in `schema_migrations`) |
| `npm run db:seed` | Insert sample products and customers (idempotent) |
| `npm run db:setup` | `db:migrate` + `db:seed` |
| `npm run db:reset` | **Dev only:** drop the schema, then re-migrate and re-seed |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` / `npm run typecheck` | ESLint / `next typegen` + `tsc --noEmit` |

### Seed data

| SKU | Product | Unit price (BDT) | Stock |
| --- | --- | ---: | ---: |
| ELEC-HP-001 | Wireless Bluetooth Headphones | 2,500.00 | 10 |
| ELEC-PB-002 | 20000mAh Power Bank | 1,850.00 | 5 |
| ELEC-SW-003 | Smart Watch Series 5 | 4,200.00 | 2 |
| ACC-CB-004 | USB-C Fast Charging Cable | 350.00 | 25 |
| ACC-MS-005 | Wireless Optical Mouse | 750.00 | 0 *(demonstrates out-of-stock)* |

| Customer | Phone | Delivery address |
| --- | --- | --- |
| Rahim Uddin | 01711000001 | House 12, Road 5, Mohakhali DOHS, Dhaka 1206 |
| Nusrat Jahan | 01811000002 | Flat 4B, House 27, Road 11, Banani, Dhaka 1213 |

---

## Database schema

```mermaid
erDiagram
    customers ||--o{ orders : places
    orders ||--|{ order_items : contains
    products ||--o{ order_items : "sold as"

    customers {
        int id PK
        varchar name
        varchar phone UK "normalised 01XXXXXXXXX"
        text address
        timestamptz created_at
    }
    products {
        int id PK
        varchar sku UK
        varchar title
        numeric unit_price "NUMERIC(12,2) BDT"
        int stock "CHECK stock >= 0"
    }
    orders {
        int id PK
        bigint order_number UK "sequence from 1001"
        text order_code UK "generated: ORD-1001"
        int customer_id FK
        enum source "ADMIN_MANUAL"
        int total_quantity
        numeric total_amount
        enum payment_status "PAID | PARTIAL | DUE"
        enum payment_method "CASH | BKASH | NAGAD | BANK_TRANSFER | POS_CARD"
        numeric paid_amount
        numeric due_amount
        timestamptz created_at
    }
    order_items {
        int id PK
        int order_id FK
        int product_id FK
        smallint line_no "1 = primary item"
        varchar product_sku "snapshot"
        varchar product_title "snapshot"
        numeric unit_price "snapshot"
        int quantity "CHECK > 0"
        numeric line_total "CHECK = unit_price * quantity"
    }
```

Key design decisions (see [`db/migrations/001_initial_schema.sql`](db/migrations/001_initial_schema.sql)):

- **Order IDs** come from a PostgreSQL sequence starting at 1001. `order_code` is a stored generated column (`'ORD-' || order_number`), and the UI shows it as `#ORD-1001`.
- **Business rules are also enforced by the database**, as a second line of defence behind the API:
  - `products_stock_check`: stock can never go negative
  - `orders_payment_rules`: PAID → paid = total and due = 0 · PARTIAL → 0 < paid < total · DUE → paid = 0 and due = total
  - `orders_amounts_balance`: paid + due = total
  - `order_items_line_total_check`: line total = unit price × quantity
- **Line items snapshot** the SKU, title and unit price at the time of sale, so later catalogue changes never rewrite history.
- **Phone numbers are normalised** (`+880 1711-000001` → `01711000001`) before the unique constraint applies, so formatting can't create duplicates.
- Money is `NUMERIC(12,2)` in the database and **integer poisha** in TypeScript, with no floating-point drift.

---

## API

All endpoints return JSON. Success: `{ "data": ... }`. Errors share one shape:

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Not enough stock for some items.",
    "fieldErrors": { "items.1.quantity": ["Only 2 in stock."] },
    "stockIssues": [{ "productId": 3, "title": "Smart Watch Series 5", "requested": 3, "available": 2 }]
  }
}
```

| Method & path | Description | Success | Errors |
| --- | --- | --- | --- |
| `GET /api/customers?search=&limit=` | Search customers by (partial) name or phone (`+880`/`880` prefixes understood). `limit` 1–50, default 20 | `200` | `400` |
| `POST /api/customers` | Create a customer `{ name, phone, address }` | `201` | `400` validation, `409 DUPLICATE_PHONE` |
| `GET /api/products` | All products with current stock (always read live) | `200` | `500` |
| `GET /api/orders?search=&paymentStatus=&limit=` | Order listing, newest first. `search` matches order ID (`#ORD-1001`, `ORD-1001`, `1001`), customer name or phone. `paymentStatus` = `PAID` / `PARTIAL` / `DUE` (case-insensitive; empty or `ALL` = no filter) | `200` | `400` |
| `POST /api/orders` | Create an order (body below) | `201` | `400` validation / payment rules, `404` customer or product not found, `409 INSUFFICIENT_STOCK` |

Unexpected failures return `500 INTERNAL_ERROR` (details logged server-side, never leaked). Malformed JSON returns `400 INVALID_JSON`.

### `POST /api/orders`

```json
{
  "customerId": 1,
  "items": [
    { "productId": 1, "quantity": 2 },
    { "productId": 2, "quantity": 1 }
  ],
  "paymentStatus": "PARTIAL",
  "paymentMethod": "BKASH",
  "paidAmount": 2000
}
```

`paidAmount` is required for `PARTIAL`. For `PAID` and `DUE` it may be omitted, since the server derives it; if sent, it must match the rule.

What happens inside a **single transaction** ([`src/server/orders.ts`](src/server/orders.ts)):

1. Validate the body (zod): positive integer quantities, 1–50 lines, no duplicate products, known status and method.
2. Check the customer exists → `404`.
3. `SELECT … FOR UPDATE` the ordered products **in id order**. Concurrent orders for the same product are serialised, and the consistent lock order prevents deadlocks.
4. Every product must exist → `404`. Every quantity must be ≤ the locked stock → `409` with per-line `stockIssues`.
5. Price every line **from the database** (client prices are never trusted) and compute totals in poisha.
6. Apply the settlement rules to the server-side total → `400` if broken.
7. Deduct stock (`UPDATE … FROM unnest(...)`), insert the order and its line items, commit.

Any failure rolls back everything, so stock is never partially deducted. Verified with a race test: 3 parallel orders for the last 2 units gave exactly two `201`s and one `409`, and stock ended at 0.

---

## Front-end behaviour

- **Customer (Step 1):** an accessible combobox (keyboard ↑ ↓ Enter Esc) backed by `GET /api/customers`. **"+ Create New Customer"** opens a native `<dialog>`, pre-filled from what was typed. The modal is rendered outside the order form and owns only its own fields; saving dispatches `selectCustomer`, which changes nothing but the customer. All items, quantities and payment inputs are preserved, and this is covered by a unit test.
- **Items (Step 2):** add or remove rows. Each row shows a product selector with stock, read-only stock, unit price from the DB, a quantity stepper capped at the available stock, and the subtotal. A stock gauge under each row shows how much of the stock the line takes ("N left" or "N short"). Quantities above stock, out-of-stock products and duplicate products are blocked in the UI. The API re-checks everything.
- **Settlement (Step 3):** the live order total and a receipt of the lines on a dark band, Full / Partial / Due modes driven by the same `settle()` function the API uses, derived paid and due amounts, and the settlement account (Cash, bKash, Nagad, Bank Transfer, POS Card). The submit button lists anything still blocking the order.
- **Submit (Step 4):** shows the new `#ORD-xxxx`, resets the form and refreshes stock. On `409` it reloads stock and explains what changed, and server field errors are mapped back onto the matching row.
- **All orders:** debounced search (press `/` to focus it) plus a status filter (server-side), colour-coded Paid / Partial / Due-Unpaid badges with icons, "+ N more" summaries, a billed / collected / outstanding summary with a proportional bar, a table on desktop and cards on phones, and skeleton, empty and error states.
- **Progress and design:** a Customer, Items and Payment progress strip shows what is complete. The UI uses Manrope, Phosphor icons, one cobalt accent for actions, and green, amber and red only for payment state. Colours meet WCAG AA contrast in both modes, controls have visible focus, and motion respects reduced-motion settings.
- **Light and dark mode:** a System / Light / Dark switch in the header (one button that opens the native picker on phones). System, the default, follows the operating system and changes with it; Light or Dark pins a scheme. The choice is saved in `localStorage`, kept in step across open tabs, and applied by a small inline script before the first paint, so the page never flashes the wrong mode. Every colour token carries a light and a dark value (`light-dark()`), so both modes come from one token system.

## Project structure

```
db/migrations/          SQL migrations (schema, enums, constraints)
scripts/                migrate / seed / reset CLI (tsx)
src/
  app/
    page.tsx            New order (manual entry)
    orders/page.tsx     All orders listing
    api/                Route handlers: customers, products, orders
  components/
    order-entry/        Order form, customer picker, create-customer dialog,
                        line items, settlement panel, draft reducer (+ tests)
    orders/             Listing view and badges
    ui/                 Button, Field, Dialog, Alert, Spinner
  hooks/                useProducts, useOrders, useDebouncedValue
  lib/                  Shared: constants, zod schemas, settlement engine,
                        money & phone helpers (+ tests), typed API client, db pool
  server/               Server-only services: customers, products, orders,
                        HTTP error handling, SQL helpers
  types/                Domain and API types
```

## Testing

```bash
npm test
```

53 unit tests cover the settlement rules (boundaries included), floating-point-safe money maths, BDT formatting, phone normalisation, request schemas and the order-draft reducer (including the modal state-preservation criterion). CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs lint, typecheck, tests, migrations against a real PostgreSQL 16 and a production build on every PR.

## Git workflow

Each feature was built on its own branch and merged into `main` through a pull request:

| PR | Branch | Scope |
| --- | --- | --- |
| #1 | `feature/database-schema` | Schema, migrations, seed, db pool |
| #2 | `feature/customers-products-api` | Customers & products endpoints, validation, error handling |
| #3 | `feature/orders-api` | Transactional order creation, settlement engine, listing API, unit tests |
| #4 | `feature/order-entry-ui` | Manual order entry UI |
| #5 | `feature/orders-listing-ui` | All orders listing UI |
| #6 | `ci/github-actions` | Continuous integration |
| #7 | `docs/readme` | This README |
