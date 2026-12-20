import type { Metadata } from "next";
import { OrderEntryForm } from "@/components/order-entry/OrderEntryForm";

export const metadata: Metadata = {
  title: "New order",
};

export default function NewOrderPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 sm:pt-10">
      <header>
        <h1 className="text-page-title text-ink">New order</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Pick a customer, add items against live stock and settle the payment.
        </p>
      </header>
      <OrderEntryForm />
    </div>
  );
}
