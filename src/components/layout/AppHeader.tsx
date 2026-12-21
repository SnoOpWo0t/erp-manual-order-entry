import Link from "next/link";
import { NavLinks } from "./NavLinks";
import { ThemeSwitch } from "./ThemeSwitch";

/** Compact app bar: wordmark on the left, the two workspaces and the theme switch on the right. */
export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-divider bg-surface/85 backdrop-blur-md supports-[backdrop-filter]:bg-surface/70">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-lg focus-visible:outline-offset-4"
          aria-label="Order Desk home"
        >
          <span aria-hidden className="grid size-8 place-items-center rounded-[10px] bg-slab text-slab-ink">
            <svg viewBox="0 0 24 24" className="size-[18px]" fill="none">
              <path
                d="M6 4.5h12a1 1 0 0 1 1 1V20l-2.5-1.5L14 20l-2-1.5L10 20l-2.5-1.5L5 20V5.5a1 1 0 0 1 1-1Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path d="M8.5 9h7M8.5 12.5h4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </span>
          <span className="hidden text-section-title text-ink sm:inline">Order Desk</span>
        </Link>
        <div className="flex items-center gap-1 sm:gap-3">
          <NavLinks />
          <ThemeSwitch />
        </div>
      </div>
    </header>
  );
}
