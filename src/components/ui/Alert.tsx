import { CheckCircleIcon, InfoIcon, WarningCircleIcon } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type AlertTone = "error" | "success" | "info";

const TONES: Record<AlertTone, { box: string; icon: string; Icon: typeof InfoIcon }> = {
  error: { box: "bg-due-wash", icon: "text-due", Icon: WarningCircleIcon },
  success: { box: "bg-paid-wash", icon: "text-paid", Icon: CheckCircleIcon },
  info: { box: "bg-accent-wash", icon: "text-accent", Icon: InfoIcon },
};

interface AlertProps {
  tone: AlertTone;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function Alert({ tone, title, children, action, className }: AlertProps) {
  const { box, icon, Icon } = TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex animate-row-in flex-wrap items-start gap-3 rounded-2xl border border-transparent px-4 py-3.5",
        box,
        className,
      )}
    >
      <Icon aria-hidden weight="fill" className={cn("mt-0.5 size-5 shrink-0", icon)} />
      <div className="min-w-0 flex-1">
        <p className="text-label text-ink">{title}</p>
        {children && <div className="mt-0.5 text-sm text-ink-secondary">{children}</div>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-1">{action}</div>}
    </div>
  );
}
