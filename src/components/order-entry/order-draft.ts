/**
 * Order entry form model: a pure reducer for the draft plus a pure evaluator
 * that derives line totals, stock errors, settlement and the API payload.
 * Keeping this logic out of the components makes it unit-testable.
 */
import { MAX_ORDER_LINES, type PaymentMethod, type PaymentStatus } from "@/lib/constants";
import { calculateLineTotal, calculateOrderTotal, settle, type SettlementResult } from "@/lib/settlement";
import type { CreateOrderInput } from "@/lib/validation";
import type { Customer, Product } from "@/types/domain";

export interface DraftLine {
  key: number;
  productId: number | null;
  /** Raw input value so the field can be temporarily empty while typing. */
  quantity: string;
}

export interface OrderDraft {
  customer: Customer | null;
  lines: DraftLine[];
  paymentStatus: PaymentStatus;
  /** Raw input value; only editable for partial payments. */
  paidAmount: string;
  paymentMethod: PaymentMethod | "";
  nextKey: number;
}

export type DraftAction =
  | { type: "selectCustomer"; customer: Customer | null }
  | { type: "addLine" }
  | { type: "removeLine"; key: number }
  | { type: "setLineProduct"; key: number; productId: number | null }
  | { type: "setLineQuantity"; key: number; quantity: string }
  | { type: "setPaymentStatus"; status: PaymentStatus }
  | { type: "setPaidAmount"; value: string }
  | { type: "setPaymentMethod"; method: PaymentMethod | "" }
  | { type: "reset" };

export function createInitialDraft(): OrderDraft {
  return {
    customer: null,
    lines: [{ key: 1, productId: null, quantity: "1" }],
    paymentStatus: "PAID",
    paidAmount: "",
    paymentMethod: "CASH",
    nextKey: 2,
  };
}

function updateLine(draft: OrderDraft, key: number, patch: Partial<DraftLine>): OrderDraft {
  return {
    ...draft,
    lines: draft.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
  };
}

export function draftReducer(draft: OrderDraft, action: DraftAction): OrderDraft {
  switch (action.type) {
    case "selectCustomer":
      // Only the customer changes: lines and payment details are preserved.
      return { ...draft, customer: action.customer };

    case "addLine":
      if (draft.lines.length >= MAX_ORDER_LINES) return draft;
      return {
        ...draft,
        lines: [...draft.lines, { key: draft.nextKey, productId: null, quantity: "1" }],
        nextKey: draft.nextKey + 1,
      };

    case "removeLine": {
      const lines = draft.lines.filter((line) => line.key !== action.key);
      // Always keep one (empty) row so the table never disappears.
      if (lines.length === 0) {
        return {
          ...draft,
          lines: [{ key: draft.nextKey, productId: null, quantity: "1" }],
          nextKey: draft.nextKey + 1,
        };
      }
      return { ...draft, lines };
    }

    case "setLineProduct":
      return updateLine(draft, action.key, { productId: action.productId });

    case "setLineQuantity":
      return updateLine(draft, action.key, { quantity: action.quantity });

    case "setPaymentStatus":
      return { ...draft, paymentStatus: action.status };

    case "setPaidAmount":
      return { ...draft, paidAmount: action.value };

    case "setPaymentMethod":
      return { ...draft, paymentMethod: action.method };

    case "reset":
      return createInitialDraft();
  }
}

// ---------------------------------------------------------------------------
// Evaluation
// ---------------------------------------------------------------------------

export type LineIssue = "missing-product" | "invalid-quantity" | "exceeds-stock" | "out-of-stock";

export interface EvaluatedLine {
  key: number;
  product: Product | null;
  quantity: number | null;
  lineTotal: number;
  /** Stock left after this line is fulfilled (null when unknown). */
  remainingStock: number | null;
  issue: LineIssue | null;
  message: string | null;
}

export interface DraftEvaluation {
  lines: EvaluatedLine[];
  totalAmount: number;
  totalQuantity: number;
  settlement: SettlementResult;
  /** Human-readable reasons the order cannot be submitted yet. */
  blockers: string[];
  payload: CreateOrderInput | null;
}

function parseQuantity(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return value >= 1 ? value : null;
}

/** Parse a BDT amount typed by the user; null for empty / invalid input. */
export function parseAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+(\.\d{0,2})?$/.test(trimmed)) return null;
  return Number(trimmed);
}

function evaluateLine(line: DraftLine, productsById: ReadonlyMap<number, Product>): EvaluatedLine {
  const product = line.productId === null ? null : (productsById.get(line.productId) ?? null);
  const quantity = parseQuantity(line.quantity);
  const base = { key: line.key, product, quantity };

  if (!product) {
    return { ...base, lineTotal: 0, remainingStock: null, issue: "missing-product", message: "Select a product." };
  }
  if (product.stock === 0) {
    return { ...base, lineTotal: 0, remainingStock: 0, issue: "out-of-stock", message: "Out of stock." };
  }
  if (quantity === null) {
    return {
      ...base,
      lineTotal: 0,
      remainingStock: product.stock,
      issue: "invalid-quantity",
      message: "Enter a whole number of at least 1.",
    };
  }
  if (quantity > product.stock) {
    return {
      ...base,
      lineTotal: calculateLineTotal({ unitPrice: product.unitPrice, quantity }),
      remainingStock: product.stock - quantity,
      issue: "exceeds-stock",
      message: `Only ${product.stock} in stock.`,
    };
  }
  return {
    ...base,
    lineTotal: calculateLineTotal({ unitPrice: product.unitPrice, quantity }),
    remainingStock: product.stock - quantity,
    issue: null,
    message: null,
  };
}

export function evaluateDraft(draft: OrderDraft, productsById: ReadonlyMap<number, Product>): DraftEvaluation {
  const lines = draft.lines.map((line) => evaluateLine(line, productsById));
  const validLines = lines.filter(
    (line): line is EvaluatedLine & { product: Product; quantity: number } =>
      line.issue === null && line.product !== null && line.quantity !== null,
  );

  const totalAmount = calculateOrderTotal(
    validLines.map((line) => ({ unitPrice: line.product.unitPrice, quantity: line.quantity })),
  );
  const totalQuantity = validLines.reduce((sum, line) => sum + line.quantity, 0);

  const paidInput = draft.paymentStatus === "PARTIAL" ? parseAmount(draft.paidAmount) : undefined;
  const settlement = settle({ totalAmount, paymentStatus: draft.paymentStatus, paidAmount: paidInput });

  const blockers: string[] = [];
  if (!draft.customer) blockers.push("Select or create a customer.");
  const invalidLineCount = lines.length - validLines.length;
  if (invalidLineCount > 0) {
    blockers.push(
      invalidLineCount === 1 ? "Fix 1 item line." : `Fix ${invalidLineCount} item lines.`,
    );
  } else if (!settlement.ok) {
    blockers.push(settlement.error);
  }
  if (!draft.paymentMethod) blockers.push("Choose a settlement account.");

  const payload: CreateOrderInput | null =
    blockers.length === 0 && draft.customer && draft.paymentMethod && settlement.ok
      ? {
          customerId: draft.customer.id,
          items: validLines.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
          paymentStatus: draft.paymentStatus,
          paymentMethod: draft.paymentMethod,
          paidAmount: settlement.paidAmount,
        }
      : null;

  return { lines, totalAmount, totalQuantity, settlement, blockers, payload };
}
