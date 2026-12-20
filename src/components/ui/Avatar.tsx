import { cn } from "@/lib/cn";

/** Initials avatar for a customer (first letters of the first two name parts). */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full bg-accent-wash text-xs font-semibold text-accent-hover",
        className,
      )}
    >
      {initials || "?"}
    </span>
  );
}
