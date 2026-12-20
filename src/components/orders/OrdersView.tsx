"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { useOrders } from "@/hooks/useOrders";
import { cn } from "@/lib/cn";
import { PAYMENT_METHOD_LABELS, PAYMENT_STATUSES, PAYMENT_STATUS_LABELS, type PaymentStatus } from "@/lib/constants";
import { formatBDT, fromPoisha, toPoisha } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import type { OrderListItem } from "@/types/domain";
import { PaymentStatusBadge, SourceBadge } from "./badges";

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Dhaka",
});

const COLUMNS = [
  { label: "Order", className: "w-[170px]" },
  { label: "Customer", className: "w-[190px]" },
  { label: "Products", className: "" },
  { label: "Qty", className: "w-[64px] text-right" },
  { label: "Total", className: "w-[130px] text-right" },
  { label: "Payment", className: "w-[230px]" },
] as const;

function OrderRow({ order }: { order: OrderListItem }) {
  const moreCount = order.lineCount - 1;
  return (
    <tr className="align-top transition-colors hover:bg-paper/70">
      <td className="px-4 py-3.5">
        <p className="font-mono text-[13px] font-medium text-ink">#{order.orderCode}</p>
        <div className="mt-1.5 flex flex-col items-start gap-1">
          <SourceBadge source={order.source} />
          <time dateTime={order.createdAt} className="text-[11px] tabular-nums text-ink-tertiary">
            {dateFormatter.format(new Date(order.createdAt))}
          </time>
        </div>
      </td>
      <td className="px-4 py-3.5">
        <p className="font-medium text-ink">{order.customer.name}</p>
        <p className="mt-0.5 font-mono text-[12px] tabular-nums text-ink-tertiary">
          {formatPhone(order.customer.phone)}
        </p>
      </td>
      <td className="px-4 py-3.5">
        <p className="text-ink-secondary">
          {order.primaryItemTitle}
          {moreCount > 0 && (
            <span className="ml-1.5 whitespace-nowrap rounded bg-well px-1.5 py-px text-[12px] font-medium text-ink-tertiary shadow-[inset_0_0_0_1px_var(--color-rule-soft)]">
              + {moreCount} more
            </span>
          )}
        </p>
      </td>
      <td className="px-4 py-3.5 text-right font-mono tabular-nums text-ink">{order.totalQuantity}</td>
      <td className="px-4 py-3.5 text-right font-mono font-medium tabular-nums text-ink">
        {formatBDT(order.totalAmount)}
      </td>
      <td className="px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <PaymentStatusBadge status={order.paymentStatus} />
          <span className="text-[12px] text-ink-secondary">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
        </div>
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 font-mono text-[12px] tabular-nums">
          <dt className="text-ink-tertiary">Paid</dt>
          <dd className="text-ink-secondary">{formatBDT(order.paidAmount)}</dd>
          <dt className="text-ink-tertiary">Due</dt>
          <dd className={order.dueAmount > 0 ? "font-medium text-due" : "text-ink-secondary"}>
            {formatBDT(order.dueAmount)}
          </dd>
        </dl>
      </td>
    </tr>
  );
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }, (_, index) => (
        <tr key={index} aria-hidden>
          {COLUMNS.map((column) => (
            <td key={column.label} className="px-4 py-4">
              <div className="h-3.5 w-3/4 animate-pulse rounded bg-well" />
              <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-well" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function OrdersView() {
  const searchId = useId();
  const statusId = useId();
  const [search, setSearch] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "">("");
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const { orders, initialLoading, loading, error, reload } = useOrders({
    search: debouncedSearch,
    paymentStatus,
  });

  const hasFilters = debouncedSearch !== "" || paymentStatus !== "";
  // Summed in integer poisha to avoid floating-point drift.
  const totals = useMemo(() => {
    const sum = orders.reduce(
      (acc, order) => ({
        amount: acc.amount + toPoisha(order.totalAmount),
        paid: acc.paid + toPoisha(order.paidAmount),
        due: acc.due + toPoisha(order.dueAmount),
      }),
      { amount: 0, paid: 0, due: 0 },
    );
    return { amount: fromPoisha(sum.amount), paid: fromPoisha(sum.paid), due: fromPoisha(sum.due) };
  }, [orders]);

  return (
    <div className="mt-6 flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative flex-1 sm:max-w-md">
            <label htmlFor={searchId} className="sr-only">
              Search orders
            </label>
            <svg
              aria-hidden
              viewBox="0 0 16 16"
              fill="none"
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
            >
              <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
              <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input
              id={searchId}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Order ID, customer name or phone"
              className="control h-10 pl-9 pr-3 text-sm"
            />
          </div>
          <div className="sm:w-52">
            <label htmlFor={statusId} className="sr-only">
              Payment status
            </label>
            <select
              id={statusId}
              value={paymentStatus}
              onChange={(event) =>
                setPaymentStatus(PAYMENT_STATUSES.find((status) => status === event.target.value) ?? "")
              }
              className="control h-10 px-3 text-sm"
            >
              <option value="">All payment statuses</option>
              {PAYMENT_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {PAYMENT_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={reload} disabled={loading} aria-label="Refresh orders">
            {loading ? <Spinner /> : (
              <svg aria-hidden viewBox="0 0 16 16" fill="none" className="size-4">
                <path
                  d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            Refresh
          </Button>
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-carbon px-3.5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14)] transition-colors hover:bg-carbon-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-carbon"
          >
            <span aria-hidden className="text-base leading-none">+</span>
            New order
          </Link>
        </div>
      </div>

      {error && (
        <Alert
          tone="error"
          title="Could not load orders"
          action={
            <Button size="sm" onClick={reload}>
              Retry
            </Button>
          }
        >
          {error}
        </Alert>
      )}

      {/* Ledger summary for the current view */}
      {!initialLoading && orders.length > 0 && (
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-ink-tertiary" aria-live="polite">
          <span>
            <span className="font-medium tabular-nums text-ink">{orders.length}</span>{" "}
            {orders.length === 1 ? "order" : "orders"}
            {hasFilters && " matching"}
          </span>
          <span>
            Billed <span className="font-mono font-medium tabular-nums text-ink">{formatBDT(totals.amount)}</span>
          </span>
          <span>
            Collected <span className="font-mono font-medium tabular-nums text-paid">{formatBDT(totals.paid)}</span>
          </span>
          <span>
            Outstanding <span className="font-mono font-medium tabular-nums text-due">{formatBDT(totals.due)}</span>
          </span>
        </p>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-xl bg-sheet shadow-[0_0_0_1px_var(--color-rule)]">
        <div className="overflow-x-auto">
          <table
            aria-busy={loading || undefined}
            className={cn(
              "w-full min-w-[960px] border-collapse text-left text-sm transition-opacity duration-150",
              loading && !initialLoading && "opacity-60",
            )}
          >
            <caption className="sr-only">All orders</caption>
            <thead>
              <tr className="border-b border-rule bg-paper/60">
                {COLUMNS.map((column) => (
                  <th
                    key={column.label}
                    scope="col"
                    className={cn(
                      "px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.06em] text-ink-tertiary",
                      column.className,
                    )}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-rule-soft">
              {initialLoading ? (
                <SkeletonRows />
              ) : (
                orders.map((order) => <OrderRow key={order.id} order={order} />)
              )}
            </tbody>
          </table>
        </div>

        {!initialLoading && !error && orders.length === 0 && (
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            {hasFilters ? (
              <>
                <p className="font-medium text-ink">No orders match these filters</p>
                <p className="text-[13px] text-ink-tertiary">Try a different order ID, name or phone number.</p>
                <Button
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setPaymentStatus("");
                  }}
                >
                  Clear filters
                </Button>
              </>
            ) : (
              <>
                <p className="font-medium text-ink">No orders yet</p>
                <p className="text-[13px] text-ink-tertiary">Orders placed from the order desk will appear here.</p>
                <Link href="/" className="text-[13px] font-medium text-carbon hover:underline">
                  Create the first order →
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
