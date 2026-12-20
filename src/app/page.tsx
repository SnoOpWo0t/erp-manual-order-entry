import type { Metadata } from "next";
import { OrderEntryForm } from "@/components/order-entry/OrderEntryForm";

export const metadata: Metadata = {
  title: "New order",
};

export default function NewOrderPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6">
      <header className="mb-1">
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-tertiary">
          Orders / Manual entry
        </p>
        <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink">
          New manual order
        </h1>
        <p className="mt-1 text-[14px] text-ink-secondary">
          Pick a customer, add items against live stock, and settle the payment.
        </p>
      </header>
      <OrderEntryForm />
    </div>
  );
}
