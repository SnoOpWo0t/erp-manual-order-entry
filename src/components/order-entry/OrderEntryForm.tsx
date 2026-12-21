"use client";

import { CheckIcon, ListBulletsIcon, UserPlusIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useCallback, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useProducts } from "@/hooks/useProducts";
import { ApiClientError, apiRequest, errorMessage } from "@/lib/api-client";
import { cn } from "@/lib/cn";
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

function Section({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="panel p-5 sm:p-6">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-section-title text-ink">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-ink-secondary">{description}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

type StepState = "done" | "current" | "upcoming";

/** Customer, items, payment: shows which parts of the order are complete. */
function ProgressSteps({ steps }: { steps: { label: string; state: StepState }[] }) {
  return (
    <ol aria-label="Order progress" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      {steps.map((step, index) => (
        <li key={step.label} className="flex items-center gap-1.5 sm:gap-2">
          {index > 0 && <span aria-hidden className="h-px w-3 bg-divider-strong sm:w-8" />}
          <span
            className={cn(
              "flex items-center gap-1.5 whitespace-nowrap rounded-full py-1 pl-1 pr-2.5 text-label transition-colors duration-200 sm:gap-2 sm:pr-3",
              step.state === "done" && "bg-paid-wash text-paid",
              step.state === "current" && "bg-accent-wash text-link-hover",
              step.state === "upcoming" && "text-ink-secondary",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "grid size-6 place-items-center rounded-full text-caption font-semibold tabular-nums",
                step.state === "done" && "bg-paid-solid text-on-solid",
                step.state === "current" && "bg-accent-solid text-on-solid",
                step.state === "upcoming" && "bg-surface-hover text-ink-secondary",
              )}
            >
              {step.state === "done" ? <CheckIcon weight="bold" className="size-3.5" /> : index + 1}
            </span>
            {step.label}
            <span className="sr-only">
              {step.state === "done" ? ", complete" : step.state === "current" ? ", in progress" : ", to do"}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Confirmation after an order is saved: the check draws once. */
function SavedBanner({ order, onDismiss }: { order: Order; onDismiss: () => void }) {
  return (
    <div
      role="status"
      className="flex animate-row-in flex-wrap items-center gap-4 rounded-2xl border border-transparent bg-paid-wash px-5 py-4"
    >
      <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-paid-solid text-on-solid">
        <svg viewBox="0 0 24 24" className="size-5" fill="none">
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="24"
            className="animate-check-draw"
          />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-section-title text-ink">Order #{order.orderCode} saved</p>
        <p className="mt-0.5 text-sm text-ink-secondary">
          {order.customer.name}, {order.totalQuantity} {order.totalQuantity === 1 ? "unit" : "units"} for{" "}
          {formatBDT(order.totalAmount)}.{" "}
          {order.dueAmount > 0 ? <>{formatBDT(order.dueAmount)} is due. </> : "Fully paid. "}
          Stock has been deducted.
        </p>
      </div>
      <div className="flex items-center gap-1">
        <Link
          href="/orders"
          className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-label text-paid transition-colors duration-150 hover:bg-surface/60"
        >
          <ListBulletsIcon aria-hidden className="size-4" />
          View all orders
        </Link>
        <Button size="sm" variant="ghost" onClick={onDismiss}>
          Dismiss
        </Button>
      </div>
    </div>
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

  const customerDone = draft.customer !== null;
  const itemsDone = evaluation.lines.length > 0 && evaluation.lines.every((line) => line.issue === null);
  const paymentDone = itemsDone && evaluation.settlement.ok && draft.paymentMethod !== "";
  const doneFlags = [customerDone, itemsDone, paymentDone];
  const firstOpen = doneFlags.indexOf(false);
  const steps = ["Customer", "Items", "Payment"].map((label, index) => ({
    label,
    state: (doneFlags[index] ? "done" : index === firstOpen ? "current" : "upcoming") as StepState,
  }));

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
                Stock changed while this order was open.{" "}
                {error.stockIssues
                  .map((issue) => `${issue.title}: ${issue.available} available, ${issue.requested} requested`)
                  .join("; ")}
                . Adjust the quantities and place the order again.
              </>
            ),
          });
        } else if (error.code === "NOT_FOUND" && error.fieldErrors.customerId) {
          rawDispatch({ type: "selectCustomer", customer: null });
          setSubmitError({ title: "Customer not found", detail: "Select the customer again." });
        } else {
          setSubmitError({ title: "The order was not saved", detail: error.message });
        }
      } else {
        setSubmitError({ title: "The order was not saved", detail: errorMessage(error) });
      }
      scrollToFeedback();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <ProgressSteps steps={steps} />
        {refreshing && !initialLoading && (
          <span className="text-caption text-ink-tertiary" aria-live="polite">
            Refreshing stock…
          </span>
        )}
      </div>

      <div ref={feedbackRef} className="mt-5 flex scroll-mt-24 flex-col gap-3 empty:hidden">
        {lastOrder && <SavedBanner order={lastOrder} onDismiss={() => setLastOrder(null)} />}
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
        className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(340px,384px)] lg:gap-6"
      >
        <div className="flex min-w-0 flex-col gap-5 lg:gap-6">
          <Section
            title="Customer"
            description="Search by name or phone, or add someone new."
            action={
              <Button
                size="sm"
                variant="accent-ghost"
                onClick={() => setDialog({ key: Date.now(), search: "" })}
              >
                <UserPlusIcon aria-hidden className="size-4" />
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

          <Section title="Items" description="Prices come from the catalogue. Quantities stop at live stock.">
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

        <aside className="lg:sticky lg:top-24">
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
