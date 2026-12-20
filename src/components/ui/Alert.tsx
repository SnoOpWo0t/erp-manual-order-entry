import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type AlertTone = "error" | "success" | "info";

const TONES: Record<AlertTone, { box: string; mark: string; glyph: string }> = {
  error: { box: "bg-due-wash text-due", mark: "bg-due text-white", glyph: "!" },
  success: { box: "bg-paid-wash text-paid", mark: "bg-paid text-white", glyph: "✓" },
  info: { box: "bg-carbon-wash text-carbon", mark: "bg-carbon text-white", glyph: "i" },
};

interface AlertProps {
  tone: AlertTone;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function Alert({ tone, title, children, action, className }: AlertProps) {
  const styles = TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-lg px-4 py-3", styles.box, className)}
    >
      <span
        aria-hidden
        className={cn(
          "mt-px grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold",
          styles.mark,
        )}
      >
        {styles.glyph}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        {children && <div className="mt-0.5 text-[13px] text-ink-secondary">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
