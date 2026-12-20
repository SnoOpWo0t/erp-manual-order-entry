import Link from "next/link";
import { NavLinks } from "./NavLinks";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-rule bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-carbon">
          <span
            aria-hidden
            className="grid size-7 place-items-center rounded-md bg-carbon font-mono text-[11px] font-medium tracking-tight text-white"
          >
            OD
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-ink">Order Desk</span>
          <span className="hidden rounded border border-rule px-1.5 py-px font-mono text-[10px] uppercase tracking-wider text-ink-tertiary sm:inline">
            ERP · Admin
          </span>
        </Link>
        <NavLinks />
      </div>
    </header>
  );
}
