"use client";

import { useId } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { cn } from "@/lib/cn";
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_MODE_LABELS,
  PAYMENT_STATUSES,
  type PaymentStatus,
} from "@/lib/constants";
import { formatBDT } from "@/lib/money";
import type { DraftAction, DraftEvaluation, OrderDraft } from "./order-draft";

interface SettlementPanelProps {
  draft: OrderDraft;
  evaluation: DraftEvaluation;
  dispatch: (action: DraftAction) => void;
  submitting: boolean;
  showAllErrors: boolean;
  serverPaidError: string | null;
}

const MODE_HINTS: Record<PaymentStatus, string> = {
  PAID: "Paid = total",
  PARTIAL: "0 < paid < total",
  DUE: "Paid = 0",
};

/** Step 3: the "cash memo": order total, payment mode, paid/due and settlement account. */
export function SettlementPanel({
  draft,
  evaluation,
  dispatch,
  submitting,
  showAllErrors,
  serverPaidError,
}: SettlementPanelProps) {
  const groupName = useId();
  const { totalAmount, totalQuantity, settlement, blockers, payload } = evaluation;
  const lineCount = evaluation.lines.filter((line) => line.issue === null).length;

  const isPartial = draft.paymentStatus === "PARTIAL";
  const paidDisplay =
    draft.paymentStatus === "PAID" ? totalAmount.toFixed(2) : draft.paymentStatus === "DUE" ? "0.00" : draft.paidAmount;
  const dueAmount = settlement.ok
    ? settlement.dueAmount
    : draft.paymentStatus === "DUE" || isPartial
      ? totalAmount
      : 0;

  const paidError =
    serverPaidError ??
    (isPartial && !settlement.ok && totalAmount > 0 && (draft.paidAmount.trim() !== "" || showAllErrors)
      ? settlement.error
      : null);

  return (
    <section
      aria-labelledby={`${groupName}-heading`}
      className="overflow-hidden rounded-xl bg-sheet shadow-[0_0_0_1px_var(--color-rule)]"
    >
      {/* Total: the focal point of the screen */}
      <div className="border-b border-dashed border-rule-strong px-5 pb-5 pt-4">
        <div className="flex items-center justify-between">
          <h2
            id={`${groupName}-heading`}
            className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-tertiary"
          >
            <span className="font-mono text-carbon">03</span> · Settlement
          </h2>
          <span className="font-mono text-[11px] text-ink-muted">BDT</span>
        </div>
        <p className="mt-3 text-[12px] font-medium text-ink-secondary">Order total</p>
        <output
          aria-live="polite"
          className="block font-mono text-[32px] font-medium leading-tight tracking-tight tabular-nums text-ink"
        >
          {formatBDT(totalAmount)}
        </output>
        <p className="mt-1 text-[12px] tabular-nums text-ink-tertiary">
          {totalQuantity} {totalQuantity === 1 ? "unit" : "units"} · {lineCount}{" "}
          {lineCount === 1 ? "line" : "lines"}
        </p>
      </div>

      <div className="flex flex-col gap-5 px-5 py-5">
        {/* Payment status */}
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-ink-secondary">Payment status</legend>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-well p-1 shadow-[inset_0_0_0_1px_var(--color-rule-soft)]">
            {PAYMENT_STATUSES.map((status) => {
              const checked = draft.paymentStatus === status;
              return (
                <label
                  key={status}
                  className={cn(
                    "relative flex cursor-pointer flex-col items-center rounded-md px-1 py-1.5 text-center transition-[background-color,box-shadow,color] duration-150",
                    "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-carbon",
                    checked
                      ? "bg-sheet text-ink shadow-[0_0_0_1px_var(--color-rule),0_1px_2px_rgb(27_30_39/0.08)]"
                      : "text-ink-tertiary hover:text-ink",
                  )}
                >
                  <input
                    type="radio"
                    name={groupName}
                    value={status}
                    checked={checked}
                    onChange={() => dispatch({ type: "setPaymentStatus", status })}
                    className="sr-only"
                  />
                  <span className="text-[13px] font-medium">{PAYMENT_MODE_LABELS[status]}</span>
                  <span className="hidden font-mono text-[10px] text-ink-muted sm:block">{MODE_HINTS[status]}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        {/* Paid / Due */}
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Paid amount"
            error={paidError}
            hint={isPartial ? undefined : "Set by payment status"}
            className="col-span-2 sm:col-span-1 lg:col-span-2 xl:col-span-1"
          >
            {(control) => (
              <div className="relative">
                <span
                  aria-hidden
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-ink-muted"
                >
                  ৳
                </span>
                <input
                  {...control}
                  type="number"
                  inputMode="decimal"
                  min={0.01}
                  step={0.01}
                  max={totalAmount > 0 ? totalAmount - 0.01 : undefined}
                  readOnly={!isPartial}
                  tabIndex={isPartial ? undefined : -1}
                  placeholder={isPartial ? "0.00" : undefined}
                  value={paidDisplay}
                  onChange={(event) => dispatch({ type: "setPaidAmount", value: event.target.value })}
                  className="control h-10 pl-7 pr-3 font-mono text-sm tabular-nums"
                />
              </div>
            )}
          </Field>
          <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1 lg:col-span-2 xl:col-span-1">
            <span className="flex min-h-5 items-end text-[13px] font-medium text-ink-secondary">Due amount</span>
            <output
              aria-live="polite"
              aria-label="Due amount"
              className={cn(
                "flex h-10 items-center rounded-md px-3 font-mono text-sm font-medium tabular-nums",
                dueAmount > 0 ? "bg-due-wash text-due" : "bg-paid-wash text-paid",
              )}
            >
              {formatBDT(dueAmount)}
            </output>
          </div>
        </div>

        {/* Settlement account */}
        <Field
          label="Settlement account"
          required
          error={showAllErrors && !draft.paymentMethod ? "Choose a settlement account." : null}
        >
          {(control) => (
            <select
              {...control}
              value={draft.paymentMethod}
              onChange={(event) =>
                dispatch({
                  type: "setPaymentMethod",
                  method: PAYMENT_METHODS.find((method) => method === event.target.value) ?? "",
                })
              }
              className="control h-10 px-3 text-sm"
            >
              <option value="">Select account…</option>
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {PAYMENT_METHOD_LABELS[method]}
                </option>
              ))}
            </select>
          )}
        </Field>

        <div className="flex flex-col gap-2 border-t border-rule-soft pt-4">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            aria-disabled={!payload || undefined}
            className={cn("w-full", !payload && !submitting && "opacity-60")}
          >
            {submitting ? "Placing order…" : `Place order · ${formatBDT(totalAmount)}`}
          </Button>
          {blockers.length > 0 && (
            <ul className="flex flex-col gap-0.5 text-[12px] text-ink-tertiary">
              {blockers.map((blocker) => (
                <li key={blocker} className="flex gap-1.5">
                  <span aria-hidden className="text-ink-muted">
                    –
                  </span>
                  {blocker}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
