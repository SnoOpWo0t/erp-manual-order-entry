"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface FieldControlProps {
  id: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
}

interface FieldProps {
  label: ReactNode;
  /** Visually hide the label (still announced by screen readers). */
  hideLabel?: boolean;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  /** Extra element aligned to the right of the label, e.g. an action button. */
  labelAction?: ReactNode;
  className?: string;
  children: (control: FieldControlProps) => ReactNode;
}

/**
 * Label + control + hint/error, wired together with stable unique ids
 * (hidden routes stay in the DOM with Cache Components, so ids must be unique).
 */
export function Field({
  label,
  hideLabel,
  hint,
  error,
  required,
  labelAction,
  className,
  children,
}: FieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ");

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className={cn("flex min-h-5 items-end justify-between gap-3", hideLabel && !labelAction && "sr-only")}>
        <label
          htmlFor={id}
          className={cn("text-[13px] font-medium text-ink-secondary", hideLabel && "sr-only")}
        >
          {label}
          {required && (
            <span aria-hidden className="ml-0.5 text-ink-muted">
              *
            </span>
          )}
        </label>
        {labelAction}
      </div>
      {children({
        id,
        "aria-describedby": describedBy || undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {error ? (
        <p id={errorId} className="text-[12px] font-medium text-due">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-[12px] text-ink-tertiary">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
