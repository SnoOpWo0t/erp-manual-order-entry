/**
 * Domain constants shared by the API, the database layer and the UI.
 * Values mirror the PostgreSQL enums in db/migrations/001_initial_schema.sql.
 */

export const PAYMENT_STATUSES = ["PAID", "PARTIAL", "DUE"] as const;

export const PAYMENT_METHODS = [
  "CASH",
  "BKASH",
  "NAGAD",
  "BANK_TRANSFER",
  "POS_CARD",
] as const;

export const ORDER_SOURCES = ["ADMIN_MANUAL"] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type OrderSource = (typeof ORDER_SOURCES)[number];

/** Labels used in the order listing badges. */
export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PAID: "Paid",
  PARTIAL: "Partial",
  DUE: "Due / Unpaid",
};

/** Labels used for the payment mode selector on the order form. */
export const PAYMENT_MODE_LABELS: Record<PaymentStatus, string> = {
  PAID: "Full Pay",
  PARTIAL: "Partial Pay",
  DUE: "Due / Unpaid",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: "Cash",
  BKASH: "bKash",
  NAGAD: "Nagad",
  BANK_TRANSFER: "Bank Transfer",
  POS_CARD: "POS Card",
};

export const ORDER_SOURCE_LABELS: Record<OrderSource, string> = {
  ADMIN_MANUAL: "Admin-Manual",
};

/** Hard cap on the number of line items in a single manual order. */
export const MAX_ORDER_LINES = 50;
