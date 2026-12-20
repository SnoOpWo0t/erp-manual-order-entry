import { cn } from "@/lib/cn";
import {
  ORDER_SOURCE_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderSource,
  type PaymentStatus,
} from "@/lib/constants";

const STATUS_STYLES: Record<PaymentStatus, string> = {
  PAID: "bg-paid-wash text-paid shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-paid)_28%,transparent)]",
  PARTIAL:
    "bg-partial-wash text-partial shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-partial)_30%,transparent)]",
  DUE: "bg-due-wash text-due shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-due)_28%,transparent)]",
};

/** Colour-coded "stamp" for the payment status: Paid / Partial / Due-Unpaid. */
export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.04em]",
        STATUS_STYLES[status],
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {PAYMENT_STATUS_LABELS[status]}
    </span>
  );
}

export function SourceBadge({ source }: { source: OrderSource }) {
  return (
    <span className="inline-flex items-center rounded bg-carbon-wash px-1.5 py-px text-[11px] font-medium text-carbon">
      {ORDER_SOURCE_LABELS[source]}
    </span>
  );
}
