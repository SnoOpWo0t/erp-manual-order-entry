import type { PaymentStatus } from "./constants";
import { fromPoisha, hasAtMostTwoDecimals, toPoisha } from "./money";

/**
 * Payment & settlement calculation engine, shared by the order form (live
 * preview) and the API (authoritative). Rules:
 *
 *   Full Pay (PAID)     paid = total            due = 0
 *   Partial (PARTIAL)   0 < paid < total        due = total - paid
 *   Due / Unpaid (DUE)  paid = 0                due = total
 */

export interface LineInput {
  unitPrice: number;
  quantity: number;
}

export function calculateLineTotal({ unitPrice, quantity }: LineInput): number {
  return fromPoisha(toPoisha(unitPrice) * quantity);
}

export function calculateOrderTotal(lines: readonly LineInput[]): number {
  return fromPoisha(lines.reduce((sum, line) => sum + toPoisha(line.unitPrice) * line.quantity, 0));
}

export interface SettlementInput {
  totalAmount: number;
  paymentStatus: PaymentStatus;
  /** Required for PARTIAL. For PAID / DUE it is optional but, if given, must match the rule. */
  paidAmount?: number | null;
}

export type SettlementResult =
  | { ok: true; paidAmount: number; dueAmount: number }
  | { ok: false; error: string };

export function settle({ totalAmount, paymentStatus, paidAmount }: SettlementInput): SettlementResult {
  const total = toPoisha(totalAmount);
  if (total <= 0) {
    return { ok: false, error: "Order total must be greater than zero." };
  }

  const hasPaid = paidAmount !== undefined && paidAmount !== null;
  if (hasPaid && (!Number.isFinite(paidAmount) || paidAmount < 0)) {
    return { ok: false, error: "Paid amount must be a positive number." };
  }
  if (hasPaid && !hasAtMostTwoDecimals(paidAmount)) {
    return { ok: false, error: "Paid amount can have at most 2 decimal places." };
  }
  const paid = hasPaid ? toPoisha(paidAmount) : null;

  switch (paymentStatus) {
    case "PAID":
      if (paid !== null && paid !== total) {
        return { ok: false, error: "For Full Pay the paid amount must equal the order total." };
      }
      return { ok: true, paidAmount: fromPoisha(total), dueAmount: 0 };

    case "DUE":
      if (paid !== null && paid !== 0) {
        return { ok: false, error: "For Due / Unpaid orders the paid amount must be 0." };
      }
      return { ok: true, paidAmount: 0, dueAmount: fromPoisha(total) };

    case "PARTIAL":
      if (paid === null) {
        return { ok: false, error: "Enter the amount paid for a partial payment." };
      }
      if (paid <= 0 || paid >= total) {
        return {
          ok: false,
          error: "Partial payment must be greater than 0 and less than the order total.",
        };
      }
      return { ok: true, paidAmount: fromPoisha(paid), dueAmount: fromPoisha(total - paid) };
  }
}
