"use client";

import { CircleDashedIcon, ReceiptIcon } from "@phosphor-icons/react";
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

const RECEIPT_PREVIEW_LINES = 4;

/** Step 3: the order total on an ink band, then payment mode, paid and due, and the settlement account. */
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
  const validLines = evaluation.lines.filter((line) => line.issue === null && line.product && line.quantity);
  const lineCount = validLines.length;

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

  const statusIndex = PAYMENT_STATUSES.indexOf(draft.paymentStatus);

  return (
    <section aria-labelledby={`${groupName}-heading`} className="panel overflow-hidden">
      {/* Ink band: the total is the focal point of the screen */}
      <div className="bg-slab px-6 pb-6 pt-5 text-slab-ink">
        <div className="flex items-center justify-between gap-3">
          <h2 id={`${groupName}-heading`} className="text-section-title">
            Payment
          </h2>
          <ReceiptIcon aria-hidden className="size-5 text-slab-muted" />
        </div>
        <p className="mt-5 text-sm text-slab-muted">Order total</p>
        <output aria-live="polite" className="text-figure-hero mt-1 block text-slab-ink">
          {formatBDT(totalAmount)}
        </output>
        <p className="mt-1.5 text-sm tabular-nums text-slab-muted">
          {totalQuantity} {totalQuantity === 1 ? "unit" : "units"} in {lineCount} {lineCount === 1 ? "line" : "lines"}
        </p>

        {lineCount > 0 && (
          <ul className="mt-5 flex flex-col gap-2 border-t border-slab-muted/20 pt-4 text-sm">
            {validLines.slice(0, RECEIPT_PREVIEW_LINES).map((line) => (
              <li key={line.key} className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 truncate text-slab-muted">
                  <span className="tabular-nums text-slab-ink">{line.quantity}×</span> {line.product?.title}
                </span>
                <span className="shrink-0 tabular-nums">{formatBDT(line.lineTotal)}</span>
              </li>
            ))}
            {lineCount > RECEIPT_PREVIEW_LINES && (
              <li className="text-slab-muted">and {lineCount - RECEIPT_PREVIEW_LINES} more</li>
            )}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-5 p-6">
        {/* Payment status: segmented control with a sliding indicator */}
        <fieldset>
          <legend className="mb-2 text-label text-ink">Payment status</legend>
          <div className="relative grid grid-cols-3 rounded-xl bg-surface-hover p-1">
            <span
              aria-hidden
              className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-[9px] bg-accent-wash-strong transition-transform duration-200 ease-standard"
              style={{ transform: `translateX(${statusIndex * 100}%)` }}
            />
            {PAYMENT_STATUSES.map((status) => {
              const checked = draft.paymentStatus === status;
              return (
                <label
                  key={status}
                  className={cn(
                    "relative z-10 flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-[9px] px-1 py-1.5 text-center transition-colors duration-150",
                    "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-focus",
                    checked ? "text-link-hover" : "text-ink-secondary hover:text-ink",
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
                  <span className="text-label">{PAYMENT_MODE_LABELS[status]}</span>
                  <span className={cn("hidden text-caption sm:block", checked ? "text-link-hover" : "text-ink-secondary")}>{MODE_HINTS[status]}</span>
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
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-tertiary"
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
                  className="control h-11 pl-8 pr-3 font-semibold tabular-nums"
                />
              </div>
            )}
          </Field>
          <div className="col-span-2 flex flex-col gap-1.5 sm:col-span-1 lg:col-span-2 xl:col-span-1">
            <span className="flex min-h-5 items-end text-label text-ink">Due amount</span>
            <output
              aria-live="polite"
              aria-label="Due amount"
              className={cn(
                "flex h-11 items-center rounded-[10px] border border-transparent px-3.5 font-semibold tabular-nums",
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
              className="control h-11 px-3.5"
            >
              <option value="">Select account</option>
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {PAYMENT_METHOD_LABELS[method]}
                </option>
              ))}
            </select>
          )}
        </Field>

        <div className="flex flex-col gap-3 border-t border-divider pt-5">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={submitting}
            aria-disabled={!payload || undefined}
            className={cn("w-full justify-between", !payload && !submitting && "opacity-55")}
          >
            <span>{submitting ? "Placing order…" : "Place order"}</span>
            <span className="tabular-nums">{formatBDT(totalAmount)}</span>
          </Button>
          {blockers.length > 0 && (
            <ul aria-label="Still needed" className="flex flex-col gap-1.5 text-sm text-ink-secondary">
              {blockers.map((blocker) => (
                <li key={blocker} className="flex items-start gap-2">
                  <CircleDashedIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-tertiary" />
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
