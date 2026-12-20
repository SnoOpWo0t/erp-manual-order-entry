"use client";

import Link from "next/link";
import { useCallback, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useProducts } from "@/hooks/useProducts";
import { ApiClientError, apiRequest, errorMessage } from "@/lib/api-client";
import { formatBDT } from "@/lib/money";
import type { Order } from "@/types/domain";
import { CreateCustomerDialog } from "./CreateCustomerDialog";
import { CustomerPicker } from "./CustomerPicker";
import { LineItemsEditor } from "./LineItemsEditor";
import { SettlementPanel } from "./SettlementPanel";
import { createInitialDraft, draftReducer, evaluateDraft, type DraftAction } from "./order-draft";

interface SubmitError {
  title: string;
  detail: ReactNode;
}

function Section({ step, title, description, action, children }: {
  step: string;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl bg-sheet px-5 pb-5 pt-4 shadow-[0_0_0_1px_var(--color-rule)]">
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-tertiary">
            <span className="font-mono text-carbon">{step}</span> · {title}
          </h2>
          {description && <p className="mt-1 text-[13px] text-ink-tertiary">{description}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function OrderEntryForm() {
  const [draft, rawDispatch] = useReducer(draftReducer, undefined, createInitialDraft);
  const { products, initialLoading, refreshing, error: productsError, reload } = useProducts();

  const [dialog, setDialog] = useState<{ key: number; search: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showAllErrors, setShowAllErrors] = useState(false);
  const [submitError, setSubmitError] = useState<SubmitError | null>(null);
  const [serverLineErrors, setServerLineErrors] = useState<Record<number, string>>({});
  const [serverPaidError, setServerPaidError] = useState<string | null>(null);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  const productsById = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const evaluation = useMemo(() => evaluateDraft(draft, productsById), [draft, productsById]);

  /** Any edit clears stale server-side feedback. */
  const dispatch = useCallback((action: DraftAction) => {
    rawDispatch(action);
    setServerLineErrors({});
    setServerPaidError(null);
  }, []);

  function scrollToFeedback() {
    requestAnimationFrame(() =>
      feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
    );
  }

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setLastOrder(null);
    setSubmitError(null);
    if (!evaluation.payload) {
      setShowAllErrors(true);
      return;
    }

    // Map line index → line key so server errors land on the right row.
    const lineKeys = draft.lines.map((line) => line.key);
    setSubmitting(true);
    try {
      const order = await apiRequest<Order>("/api/orders", { method: "POST", body: evaluation.payload });
      setLastOrder(order);
      setShowAllErrors(false);
      rawDispatch({ type: "reset" });
      reload();
      scrollToFeedback();
    } catch (error) {
      if (error instanceof ApiClientError) {
        const lineErrors: Record<number, string> = {};
        for (const [path, messages] of Object.entries(error.fieldErrors)) {
          const match = /^items\.(\d+)\./.exec(path);
          const key = match ? lineKeys[Number(match[1])] : undefined;
          if (key !== undefined) lineErrors[key] = messages[0];
        }
        setServerLineErrors(lineErrors);
        setServerPaidError(error.fieldErrors.paidAmount?.[0] ?? null);

        if (error.code === "INSUFFICIENT_STOCK") {
          // Someone else may have bought the stock: refresh live levels.
          reload();
          setSubmitError({
            title: "Not enough stock",
            detail: (
              <>
                Stock changed since you started this order.{" "}
                {error.stockIssues
                  .map((issue) => `${issue.title}: ${issue.available} available, ${issue.requested} requested`)
                  .join("; ")}
                . Adjust the quantities and try again.
              </>
            ),
          });
        } else if (error.code === "NOT_FOUND" && error.fieldErrors.customerId) {
          rawDispatch({ type: "selectCustomer", customer: null });
          setSubmitError({ title: "Customer not found", detail: "Please select the customer again." });
        } else {
          setSubmitError({ title: "Order was not saved", detail: error.message });
        }
      } else {
        setSubmitError({ title: "Order was not saved", detail: errorMessage(error) });
      }
      scrollToFeedback();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div ref={feedbackRef} className="flex scroll-mt-20 flex-col gap-3 empty:hidden">
        {lastOrder && (
          <Alert
            tone="success"
            title={`Order #${lastOrder.orderCode} saved`}
            action={
              <div className="flex items-center gap-1">
                <Link
                  href="/orders"
                  className="rounded-md px-2.5 py-1.5 text-[13px] font-medium text-paid transition-colors hover:bg-sheet/70 focus-visible:outline-2 focus-visible:outline-carbon"
                >
                  View all orders →
                </Link>
                <Button size="sm" variant="ghost" onClick={() => setLastOrder(null)}>
                  Dismiss
                </Button>
              </div>
            }
          >
            {lastOrder.customer.name} · {lastOrder.totalQuantity}{" "}
            {lastOrder.totalQuantity === 1 ? "unit" : "units"} · {formatBDT(lastOrder.totalAmount)} ·
            due {formatBDT(lastOrder.dueAmount)}. Stock has been deducted.
          </Alert>
        )}
        {submitError && (
          <Alert tone="error" title={submitError.title}>
            {submitError.detail}
          </Alert>
        )}
        {productsError && (
          <Alert
            tone="error"
            title="Could not load products"
            action={
              <Button size="sm" onClick={reload} loading={refreshing}>
                Retry
              </Button>
            }
          >
            {productsError}
          </Alert>
        )}
      </div>

      <form
        noValidate
        onSubmit={handleSubmit}
        aria-busy={submitting || undefined}
        className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,380px)]"
      >
        <div className="flex min-w-0 flex-col gap-5">
          <Section
            step="01"
            title="Customer"
            action={
              <Button
                size="sm"
                variant="ghost"
                className="text-carbon hover:bg-carbon-wash hover:text-carbon"
                onClick={() => setDialog({ key: Date.now(), search: "" })}
              >
                <span aria-hidden className="text-base leading-none">+</span>
                Create New Customer
              </Button>
            }
          >
            <CustomerPicker
              value={draft.customer}
              onChange={(customer) => dispatch({ type: "selectCustomer", customer })}
              onCreateNew={(search) => setDialog({ key: Date.now(), search })}
              error={showAllErrors && !draft.customer ? "Select or create a customer." : null}
            />
          </Section>

          <Section
            step="02"
            title="Items"
            description="Prices come from the catalogue. Quantities can't exceed live stock."
            action={
              refreshing && !initialLoading ? (
                <span className="text-[12px] text-ink-tertiary">Refreshing stock…</span>
              ) : undefined
            }
          >
            <LineItemsEditor
              lines={draft.lines}
              evaluated={evaluation.lines}
              products={products}
              productsLoading={initialLoading}
              showAllErrors={showAllErrors}
              serverErrors={serverLineErrors}
              dispatch={dispatch}
            />
          </Section>
        </div>

        <aside className="lg:sticky lg:top-20">
          <SettlementPanel
            draft={draft}
            evaluation={evaluation}
            dispatch={dispatch}
            submitting={submitting}
            showAllErrors={showAllErrors}
            serverPaidError={serverPaidError}
          />
        </aside>
      </form>

      {/* Rendered outside the order <form>: no nested forms, and the draft is untouched. */}
      {dialog && (
        <CreateCustomerDialog
          key={dialog.key}
          initialSearch={dialog.search}
          onClose={() => setDialog(null)}
          onCreated={(customer) => {
            dispatch({ type: "selectCustomer", customer });
            setDialog(null);
          }}
        />
      )}
    </>
  );
}
