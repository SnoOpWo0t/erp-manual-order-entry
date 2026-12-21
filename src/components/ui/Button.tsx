import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { Spinner } from "./Spinner";

type ButtonVariant = "primary" | "secondary" | "ghost" | "accent-ghost" | "quiet-danger";
type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-on-accent shadow-button hover:bg-accent-hover active:bg-accent-hover",
  secondary:
    "bg-surface text-ink shadow-button-secondary hover:bg-surface-subtle active:bg-surface-hover",
  ghost: "text-ink-secondary hover:bg-surface-hover hover:text-ink active:bg-surface-pressed",
  "accent-ghost": "text-link hover:bg-accent-wash hover:text-link-hover active:bg-accent-wash-strong",
  "quiet-danger": "text-ink-tertiary hover:bg-due-wash hover:text-due active:bg-due-wash",
};

// Phones get 44px targets; from the sm breakpoint controls settle to desktop density.
const SIZES: Record<ButtonSize, string> = {
  sm: "h-10 gap-1.5 px-3 text-label sm:h-8 sm:px-2.5 rounded-lg",
  md: "h-11 gap-2 px-4 text-label sm:h-10 rounded-[10px]",
  lg: "h-12 gap-2 px-5 text-base font-semibold rounded-xl",
};

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex shrink-0 cursor-pointer select-none items-center justify-center whitespace-nowrap font-semibold",
        "transition-[background-color,color,box-shadow,transform] duration-150 ease-standard",
        "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  );
}
