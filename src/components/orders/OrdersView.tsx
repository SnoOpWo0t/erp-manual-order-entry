"use client";

import { ArrowClockwiseIcon, MagnifyingGlassIcon, PlusIcon, ReceiptXIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Avatar } from "@/components/ui/Avatar";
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
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Dhaka",
});

const COLUMNS = [
  { label: "Order", className: "w-[11.5rem]" },
  { label: "Customer", className: "w-[14rem]" },
  { label: "Products", className: "" },
  { label: "Qty", className: "w-16 text-right" },
  { label: "Total", className: "w-32 text-right" },
  { label: "Payment", className: "w-[15rem]" },
] as const;

function productSummary(order: OrderListItem) {
  const more = order.lineCount - 1;
  return (
    <>
      <span className="text-ink">{order.primaryItemTitle}</span>
      {more > 0 && (
        <span className="ml-2 inline-flex h-5 items-center whitespace-nowrap rounded-full bg-surface-hover px-2 text-caption text-ink-secondary">
          + {more} more
        </span>
      )}
    </>
  );
}

function PaidDue({ order }: { order: OrderListItem }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-caption tabular-nums">
      <dt className="text-ink-tertiary">Paid</dt>
      <dd className="text-ink-secondary">{formatBDT(order.paidAmount)}</dd>
      <dt className="text-ink-tertiary">Due</dt>
      <dd className={order.dueAmount > 0 ? "font-semibold text-due" : "text-ink-secondary"}>
        {formatBDT(order.dueAmount)}
      </dd>
    </dl>
  );
}

function OrderRow({ order }: { order: OrderListItem }) {
  return (
    <tr className="align-top transition-colors duration-150 hover:bg-surface-subtle">
      <td className="py-4 pl-5 pr-3">
        <p className="text-label font-semibold tabular-nums text-ink">#{order.orderCode}</p>
        <div className="mt-1.5 flex flex-col items-start gap-1.5">
          <SourceBadge source={order.source} />
          <time dateTime={order.createdAt} className="text-caption tabular-nums text-ink-tertiary">
            {dateFormatter.format(new Date(order.createdAt))}
          </time>
        </div>
      </td>
      <td className="px-3 py-4">
        <div className="flex items-center gap-2.5">
          <Avatar name={order.customer.name} className="size-8" />
          <div className="min-w-0">
            <p className="truncate text-label text-ink">{order.customer.name}</p>
            <p className="text-caption tabular-nums text-ink-tertiary">{formatPhone(order.customer.phone)}</p>
          </div>
        </div>
      </td>
      <td className="px-3 py-4 text-sm">{productSummary(order)}</td>
      <td className="px-3 py-4 text-right text-sm font-semibold tabular-nums text-ink">{order.totalQuantity}</td>
      <td className="px-3 py-4 text-right text-sm font-semibold tabular-nums text-ink">{formatBDT(order.totalAmount)}</td>
      <td className="py-4 pl-3 pr-5">
        <div className="flex flex-wrap items-center gap-2">
          <PaymentStatusBadge status={order.paymentStatus} />
          <span className="text-caption text-ink-secondary">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
        </div>
        <div className="mt-2">
          <PaidDue order={order} />
        </div>
      </td>
    </tr>
  );
}

/** Phone layout: one card per order instead of a sideways-scrolling table. */
function OrderCard({ order }: { order: OrderListItem }) {
  return (
    <li className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-label font-semibold tabular-nums text-ink">#{order.orderCode}</p>
          <time dateTime={order.createdAt} className="text-caption tabular-nums text-ink-tertiary">
            {dateFormatter.format(new Date(order.createdAt))}
          </time>
        </div>
        <PaymentStatusBadge status={order.paymentStatus} />
      </div>
      <div className="flex items-center gap-2.5">
        <Avatar name={order.customer.name} className="size-8" />
        <div className="min-w-0">
          <p className="truncate text-label text-ink">{order.customer.name}</p>
          <p className="text-caption tabular-nums text-ink-tertiary">{formatPhone(order.customer.phone)}</p>
        </div>
      </div>
      <p className="text-sm">{productSummary(order)}</p>
      <div className="flex items-end justify-between gap-3 border-t border-divider pt-3">
        <div className="flex flex-col gap-1.5">
          <SourceBadge source={order.source} />
          <span className="text-caption text-ink-secondary">
            {order.totalQuantity} {order.totalQuantity === 1 ? "unit" : "units"}, {PAYMENT_METHOD_LABELS[order.paymentMethod]}
          </span>
        </div>
        <div className="text-right">
          <p className="text-base font-semibold tabular-nums text-ink">{formatBDT(order.totalAmount)}</p>
          <PaidDue order={order} />
        </div>
      </div>
    </li>
  );
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 5 }, (_, index) => (
        <tr key={index} aria-hidden>
          {COLUMNS.map((column) => (
            <td key={column.label} className="px-3 py-5 first:pl-5 last:pr-5">
              <div className="skeleton h-3.5 w-3/4" />
              <div className="skeleton mt-2 h-3 w-1/2" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/** Collected vs outstanding for the orders in view, as one proportional bar. */
function LedgerSummary({ count, billed, paid, due, filtered }: {
  count: number;
  billed: number;
  paid: number;
  due: number;
  filtered: boolean;
}) {
  const paidShare = billed > 0 ? paid / billed : 0;
  return (
    <section aria-label="Totals for the orders shown" className="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-8">
      <div className="shrink-0">
        <p className="text-caption text-ink-tertiary">
          {count} {count === 1 ? "order" : "orders"} {filtered ? "matching" : "in total"}
        </p>
        <p className="mt-0.5 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">{formatBDT(billed)}</p>
        <p className="text-caption text-ink-secondary">billed</p>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex h-2.5 overflow-hidden rounded-full bg-due-wash" aria-hidden>
          <div
            className="h-full w-full origin-left rounded-full bg-paid-strong transition-transform duration-300 ease-standard"
            style={{ transform: `scaleX(${paidShare})` }}
          />
        </div>
        <div className="mt-2.5 flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm tabular-nums">
          <span className="text-ink-secondary">
            Collected <span className="font-semibold text-paid">{formatBDT(paid)}</span>
            <span className="text-ink-tertiary"> ({Math.round(paidShare * 100)}%)</span>
          </span>
          <span className="text-ink-secondary">
            Outstanding <span className="font-semibold text-due">{formatBDT(due)}</span>
          </span>
        </div>
      </div>
    </section>
  );
}

export function OrdersView() {
  const searchId = useId();
  const statusId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "">("");
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const { orders, initialLoading, loading, error, reload } = useOrders({
    search: debouncedSearch,
    paymentStatus,
  });

  // "/" jumps to the search box (unless the user is already typing somewhere).
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

  const isEmpty = !initialLoading && !error && orders.length === 0;
  const emptyState = isEmpty && (
    <div className="panel flex flex-col items-center gap-3 px-6 py-16 text-center">
      <span aria-hidden className="grid size-12 place-items-center rounded-full bg-surface-hover text-ink-tertiary">
        <ReceiptXIcon className="size-6" />
      </span>
      {hasFilters ? (
        <>
          <p className="text-section-title text-ink">No orders match these filters</p>
          <p className="text-sm text-ink-secondary">Try another order ID, name or phone number.</p>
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
          <p className="text-section-title text-ink">No orders yet</p>
          <p className="text-sm text-ink-secondary">Orders placed from the order desk will appear here.</p>
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-label text-link transition-colors duration-150 hover:bg-accent-wash"
          >
            <PlusIcon aria-hidden weight="bold" className="size-4" />
            Create the first order
          </Link>
        </>
      )}
    </div>
  );

  return (
    <div className="mt-6 flex flex-col gap-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="relative flex-1 sm:max-w-md">
            <label htmlFor={searchId} className="sr-only">
              Search orders
            </label>
            <MagnifyingGlassIcon
              aria-hidden
              className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-tertiary"
            />
            <input
              ref={searchRef}
              id={searchId}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Order ID, customer name or phone"
              className="control h-11 pl-11 pr-10"
            />
            <kbd
              aria-hidden
              className="pointer-events-none absolute right-3 top-1/2 hidden h-6 -translate-y-1/2 place-items-center rounded-md border border-divider-strong bg-surface-subtle px-1.5 text-caption text-ink-tertiary sm:grid"
            >
              /
            </kbd>
          </div>
          <div className="sm:w-56">
            <label htmlFor={statusId} className="sr-only">
              Payment status
            </label>
            <select
              id={statusId}
              value={paymentStatus}
              onChange={(event) =>
                setPaymentStatus(PAYMENT_STATUSES.find((status) => status === event.target.value) ?? "")
              }
              className="control h-11 px-3.5"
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
            {loading ? <Spinner /> : <ArrowClockwiseIcon aria-hidden className="size-4" />}
            Refresh
          </Button>
          <Link
            href="/"
            className="inline-flex h-11 items-center gap-1.5 rounded-[10px] bg-accent px-4 text-label font-semibold text-on-accent shadow-button transition-[background-color,transform] duration-150 hover:bg-accent-hover active:scale-[0.97] sm:h-10"
          >
            <PlusIcon aria-hidden weight="bold" className="size-4" />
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

      {!initialLoading && orders.length > 0 && (
        <LedgerSummary
          count={orders.length}
          billed={totals.amount}
          paid={totals.paid}
          due={totals.due}
          filtered={hasFilters}
        />
      )}

      {emptyState}

      {/* Desktop table */}
      <div className={cn("panel hidden overflow-hidden", !isEmpty && "md:block")}>
        <div className="overflow-x-auto overscroll-x-contain">
          <table
            aria-busy={loading || undefined}
            className={cn(
              "w-full min-w-[60rem] border-collapse text-left transition-opacity duration-150",
              loading && !initialLoading && "opacity-60",
            )}
          >
            <caption className="sr-only">All orders</caption>
            <thead>
              <tr className="border-b border-divider bg-surface-subtle">
                {COLUMNS.map((column) => (
                  <th
                    key={column.label}
                    scope="col"
                    className={cn(
                      "px-3 py-3 text-caption font-semibold text-ink-secondary first:pl-5 last:pr-5",
                      column.className,
                    )}
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-divider">
              {initialLoading ? <SkeletonRows /> : orders.map((order) => <OrderRow key={order.id} order={order} />)}
            </tbody>
          </table>
        </div>
      </div>

      {/* Phone list */}
      <div className={cn("panel overflow-hidden md:hidden", isEmpty && "hidden")}>
        {initialLoading ? (
          <ul aria-hidden className="divide-y divide-divider">
            {Array.from({ length: 3 }, (_, index) => (
              <li key={index} className="flex flex-col gap-3 p-4">
                <div className="skeleton h-4 w-1/3" />
                <div className="skeleton h-3.5 w-2/3" />
                <div className="skeleton h-3.5 w-1/2" />
              </li>
            ))}
          </ul>
        ) : (
          <ul
            aria-label="All orders"
            aria-busy={loading || undefined}
            className={cn("divide-y divide-divider transition-opacity duration-150", loading && "opacity-60")}
          >
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
