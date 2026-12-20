"use client";

import { ListBulletsIcon, PlusCircleIcon } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const LINKS = [
  { href: "/", label: "New order", Icon: PlusCircleIcon },
  { href: "/orders", label: "All orders", Icon: ListBulletsIcon },
] as const;

export function NavLinks() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main">
      <ul className="flex items-center gap-1 rounded-full bg-canvas p-1 shadow-[inset_0_0_0_1px_var(--color-divider)]">
        {LINKS.map(({ href, label, Icon }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-label sm:px-3.5 transition-[background-color,color,box-shadow] duration-150 ease-standard",
                  active
                    ? "bg-surface text-ink shadow-raised"
                    : "text-ink-secondary hover:bg-surface-hover hover:text-ink",
                )}
              >
                <Icon aria-hidden weight={active ? "fill" : "regular"} className="size-4" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
