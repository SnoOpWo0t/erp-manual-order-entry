"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { apiRequest, errorMessage, isAbortError } from "@/lib/api-client";
import { cn } from "@/lib/cn";
import { formatPhone } from "@/lib/phone";
import type { Customer } from "@/types/domain";

interface CustomerPickerProps {
  value: Customer | null;
  onChange: (customer: Customer | null) => void;
  /** Open the create-customer dialog, pre-filled from what was typed. */
  onCreateNew: (typed: string) => void;
  error?: string | null;
}

interface SearchResult {
  key: string;
  customers: Customer[];
  error: string | null;
}

/**
 * Accessible typeahead (ARIA 1.2 combobox pattern) for picking a customer by
 * name or phone number. Results come from GET /api/customers?search=.
 */
export function CustomerPicker({ value, onChange, onCreateNew, error }: CustomerPickerProps) {
  const inputId = useId();
  const listboxId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [result, setResult] = useState<SearchResult | null>(null);

  // A customer chosen from anywhere (list, create dialog) clears the search text,
  // so "Change" or a form reset starts from an empty search box.
  const [previousValue, setPreviousValue] = useState(value);
  if (value !== previousValue) {
    setPreviousValue(value);
    if (value) setQuery("");
  }

  const debouncedQuery = useDebouncedValue(query.trim(), 250);
  const searchKey = debouncedQuery;
  const loading = open && result?.key !== searchKey;
  const customers = result?.customers ?? [];

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ limit: "8" });
    if (searchKey) params.set("search", searchKey);
    apiRequest<Customer[]>(`/api/customers?${params}`, { signal: controller.signal })
      .then((found) => setResult({ key: searchKey, customers: found, error: null }))
      .catch((caught: unknown) => {
        if (isAbortError(caught)) return;
        setResult({ key: searchKey, customers: [], error: errorMessage(caught) });
      });
    return () => controller.abort();
  }, [open, searchKey]);

  // Close the listbox when the route is hidden by <Activity>.
  useLayoutEffect(() => () => setOpen(false), []);

  function select(customer: Customer) {
    onChange(customer);
    setQuery("");
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, customers.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && open && activeIndex >= 0 && customers[activeIndex]) {
      event.preventDefault();
      select(customers[activeIndex]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  }

  if (value) {
    return (
      <div className="flex items-start justify-between gap-4 rounded-lg bg-well px-4 py-3.5 shadow-[inset_0_0_0_1px_var(--color-rule)]">
        <div className="min-w-0">
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <span className="text-[15px] font-semibold text-ink">{value.name}</span>
            <span className="font-mono text-[13px] tabular-nums text-ink-secondary">
              {formatPhone(value.phone)}
            </span>
          </p>
          <p className="mt-1 text-[13px] text-ink-tertiary">{value.address}</p>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            onChange(null);
            requestAnimationFrame(() => inputRef.current?.focus());
          }}
        >
          Change
        </Button>
      </div>
    );
  }

  const activeId = activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined;
  const showList = open;

  return (
    <div className="relative">
      <label htmlFor={inputId} className="sr-only">
        Search customer by name or phone
      </label>
      <div className="relative">
        <svg
          aria-hidden
          viewBox="0 0 16 16"
          fill="none"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
        >
          <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          placeholder="Search by name or phone, e.g. Rahim or 01711…"
          aria-expanded={showList}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
          className="control h-10 pl-9 pr-9 text-sm"
        />
        {loading && (
          <Spinner className="absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
        )}
      </div>

      {showList && (
        <div
          // Keep focus in the input while interacting with the list.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-20 mt-1.5 origin-top animate-[pop-in_160ms_var(--ease-out-quint)] overflow-hidden rounded-lg bg-sheet shadow-overlay"
        >
          <ul id={listboxId} role="listbox" aria-label="Customers" className="max-h-72 overflow-y-auto py-1">
            {customers.map((customer, index) => (
              <li
                key={customer.id}
                id={`${listboxId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onClick={() => select(customer)}
                onMouseEnter={() => setActiveIndex(index)}
                className={cn(
                  "flex cursor-pointer items-baseline justify-between gap-4 px-3.5 py-2.5",
                  index === activeIndex && "bg-carbon-wash",
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">{customer.name}</span>
                  <span className="block truncate text-[12px] text-ink-tertiary">{customer.address}</span>
                </span>
                <span className="shrink-0 font-mono text-[12px] tabular-nums text-ink-secondary">
                  {formatPhone(customer.phone)}
                </span>
              </li>
            ))}
          </ul>

          {!loading && result?.error && (
            <p className="px-3.5 py-3 text-[13px] text-due">{result.error}</p>
          )}
          {!loading && !result?.error && customers.length === 0 && (
            <p className="px-3.5 py-3 text-[13px] text-ink-tertiary">
              {searchKey ? <>No customer matches “{searchKey}”.</> : "No customers yet."}
            </p>
          )}
          <div className="border-t border-rule-soft p-1">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCreateNew(query.trim());
              }}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-[13px] font-medium text-carbon transition-colors hover:bg-carbon-wash"
            >
              <span aria-hidden className="text-base leading-none">+</span>
              {query.trim() ? <>Create “{query.trim()}” as a new customer</> : "Create new customer"}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p id={errorId} className="mt-1.5 text-[12px] font-medium text-due">
          {error}
        </p>
      )}
    </div>
  );
}
