-- 001_initial_schema.sql
-- Core schema for the Manual Order Entry & Order Listing module.
-- Money is stored as NUMERIC(12,2) (BDT); quantities are whole units.

CREATE TYPE payment_status AS ENUM ('PAID', 'PARTIAL', 'DUE');
CREATE TYPE payment_method AS ENUM ('CASH', 'BKASH', 'NAGAD', 'BANK_TRANSFER', 'POS_CARD');
CREATE TYPE order_source   AS ENUM ('ADMIN_MANUAL');

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
CREATE TABLE customers (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        VARCHAR(120) NOT NULL CHECK (length(btrim(name)) > 0),
  -- Stored normalised to the local 11-digit format (01XXXXXXXXX).
  phone       VARCHAR(20)  NOT NULL,
  address     TEXT         NOT NULL CHECK (length(btrim(address)) > 0),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT customers_phone_key UNIQUE (phone)
);

CREATE INDEX customers_name_lower_idx ON customers (lower(name));

-- ---------------------------------------------------------------------------
-- Products / inventory
-- ---------------------------------------------------------------------------
CREATE TABLE products (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sku         VARCHAR(40)   NOT NULL,
  title       VARCHAR(200)  NOT NULL,
  unit_price  NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  -- The CHECK is the last line of defence against overselling.
  stock       INTEGER       NOT NULL CHECK (stock >= 0),
  created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
  CONSTRAINT products_sku_key UNIQUE (sku)
);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
CREATE SEQUENCE order_number_seq START WITH 1001;

CREATE TABLE orders (
  id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_number    BIGINT         NOT NULL DEFAULT nextval('order_number_seq'),
  -- Human-facing identifier, e.g. ORD-1001 (shown in the UI as #ORD-1001).
  order_code      TEXT           GENERATED ALWAYS AS ('ORD-' || order_number::text) STORED,
  customer_id     INTEGER        NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
  source          order_source   NOT NULL DEFAULT 'ADMIN_MANUAL',
  total_quantity  INTEGER        NOT NULL CHECK (total_quantity > 0),
  total_amount    NUMERIC(12,2)  NOT NULL CHECK (total_amount > 0),
  payment_status  payment_status NOT NULL,
  payment_method  payment_method NOT NULL,
  paid_amount     NUMERIC(12,2)  NOT NULL CHECK (paid_amount >= 0),
  due_amount      NUMERIC(12,2)  NOT NULL CHECK (due_amount >= 0),
  created_at      TIMESTAMPTZ    NOT NULL DEFAULT now(),
  CONSTRAINT orders_order_number_key UNIQUE (order_number),
  CONSTRAINT orders_order_code_key   UNIQUE (order_code),
  CONSTRAINT orders_amounts_balance  CHECK (paid_amount + due_amount = total_amount),
  -- Settlement rules enforced at the database level as well as in the API.
  CONSTRAINT orders_payment_rules CHECK (
       (payment_status = 'PAID'    AND paid_amount = total_amount AND due_amount = 0)
    OR (payment_status = 'PARTIAL' AND paid_amount > 0 AND paid_amount < total_amount)
    OR (payment_status = 'DUE'     AND paid_amount = 0 AND due_amount = total_amount)
  )
);

ALTER SEQUENCE order_number_seq OWNED BY orders.order_number;

CREATE INDEX orders_customer_id_idx    ON orders (customer_id);
CREATE INDEX orders_created_at_idx     ON orders (created_at DESC);
CREATE INDEX orders_payment_status_idx ON orders (payment_status);

-- ---------------------------------------------------------------------------
-- Order line items (price/title snapshotted at time of sale)
-- ---------------------------------------------------------------------------
CREATE TABLE order_items (
  id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id       INTEGER       NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
  product_id     INTEGER       NOT NULL REFERENCES products (id) ON DELETE RESTRICT,
  -- Entry order; line 1 is the "primary item" shown in listings.
  line_no        SMALLINT      NOT NULL CHECK (line_no > 0),
  product_sku    VARCHAR(40)   NOT NULL,
  product_title  VARCHAR(200)  NOT NULL,
  unit_price     NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  quantity       INTEGER       NOT NULL CHECK (quantity > 0),
  line_total     NUMERIC(12,2) NOT NULL,
  CONSTRAINT order_items_line_total_check   CHECK (line_total = unit_price * quantity),
  CONSTRAINT order_items_order_product_key  UNIQUE (order_id, product_id),
  CONSTRAINT order_items_order_line_key     UNIQUE (order_id, line_no)
);

CREATE INDEX order_items_product_id_idx ON order_items (product_id);
