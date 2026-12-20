import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { Spinner } from "./Spinner";

type ButtonVariant = "primary" | "secondary" | "ghost" | "quiet-danger";
type ButtonSize = "sm" | "md" | "lg";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-carbon text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14)] hover:bg-carbon-strong",
  secondary: "bg-sheet text-ink shadow-[inset_0_0_0_1px_var(--color-rule-strong)] hover:bg-well",
  ghost: "text-ink-secondary hover:bg-well hover:text-ink",
  "quiet-danger": "text-ink-tertiary hover:bg-due-wash hover:text-due",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-2.5 text-[13px]",
  md: "h-9 gap-2 px-3.5 text-sm",
  lg: "h-11 gap-2 px-4 text-[15px]",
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
        "inline-flex shrink-0 select-none items-center justify-center rounded-md font-medium",
        "transition-[background-color,color,box-shadow,transform] duration-150 ease-out-quint",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-carbon",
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
