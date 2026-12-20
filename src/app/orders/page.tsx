import type { Metadata } from "next";
import { OrdersView } from "@/components/orders/OrdersView";

export const metadata: Metadata = {
  title: "All orders",
};

export default function OrdersPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 sm:pt-10">
      <header>
        <h1 className="text-page-title text-ink">All orders</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Every saved order, newest first. Search by order ID, customer name or phone.
        </p>
      </header>
      <OrdersView />
    </div>
  );
}
