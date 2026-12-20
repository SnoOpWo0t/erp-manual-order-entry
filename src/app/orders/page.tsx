import type { Metadata } from "next";
import { OrdersView } from "@/components/orders/OrdersView";

export const metadata: Metadata = {
  title: "All orders",
};

export default function OrdersPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6">
      <header>
        <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-tertiary">Orders / Ledger</p>
        <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.02em] text-ink">All orders</h1>
        <p className="mt-1 text-[14px] text-ink-secondary">
          Every saved order, newest first. Search by order ID, customer name or phone.
        </p>
      </header>
      <OrdersView />
    </div>
  );
}
