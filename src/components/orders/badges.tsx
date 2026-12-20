import { CheckCircleIcon, CircleHalfIcon, ClockIcon, UserCircleGearIcon } from "@phosphor-icons/react";
import { cn } from "@/lib/cn";
import {
  ORDER_SOURCE_LABELS,
  PAYMENT_STATUS_LABELS,
  type OrderSource,
  type PaymentStatus,
} from "@/lib/constants";

const STATUS_STYLES: Record<PaymentStatus, { box: string; Icon: typeof CheckCircleIcon }> = {
  PAID: { box: "bg-paid-wash text-paid", Icon: CheckCircleIcon },
  PARTIAL: { box: "bg-partial-wash text-partial", Icon: CircleHalfIcon },
  DUE: { box: "bg-due-wash text-due", Icon: ClockIcon },
};

/** Colour-coded payment status: Paid / Partial / Due-Unpaid. The icon and label carry the state, not colour alone. */
export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const { box, Icon } = STATUS_STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full border border-transparent pl-1.5 pr-2.5 text-caption font-semibold",
        box,
      )}
    >
      <Icon aria-hidden weight="fill" className="size-3.5" />
      {PAYMENT_STATUS_LABELS[status]}
    </span>
  );
}

export function SourceBadge({ source }: { source: OrderSource }) {
  return (
    <span className="inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-full bg-accent-wash pl-1 pr-2 text-caption text-accent-hover">
      <UserCircleGearIcon aria-hidden className="size-3.5" />
      {ORDER_SOURCE_LABELS[source]}
    </span>
  );
}
