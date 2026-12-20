"use client";

import { MagnifyingGlassIcon, MapPinIcon, PhoneIcon, UserPlusIcon } from "@phosphor-icons/react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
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
      <div className="flex animate-row-in items-start gap-3">
        <Avatar name={value.name} className="size-10" />
        <div className="min-w-0 flex-1">
          <p className="text-section-title text-ink">{value.name}</p>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-secondary">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <PhoneIcon aria-hidden className="size-4 text-ink-tertiary" />
              {formatPhone(value.phone)}
            </span>
            <span className="inline-flex min-w-0 items-start gap-1.5">
              <MapPinIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-tertiary" />
              <span className="min-w-0">{value.address}</span>
            </span>
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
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

  return (
    <div className="relative">
      <label htmlFor={inputId} className="sr-only">
        Search customer by name or phone
      </label>
      <div className="relative">
        <MagnifyingGlassIcon
          aria-hidden
          className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-tertiary"
        />
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          placeholder="Name or phone, like Rahim or 01711"
          aria-expanded={open}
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
          className="control h-12 pl-11 pr-10"
        />
        {loading && (
          <Spinner className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-tertiary" />
        )}
      </div>

      {open && (
        <div
          // Keep focus in the input while interacting with the list.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-20 mt-2 origin-top animate-pop-in overflow-hidden rounded-2xl border border-transparent bg-surface shadow-overlay"
        >
          <ul
            id={listboxId}
            role="listbox"
            aria-label="Customers"
            className="max-h-80 overflow-y-auto overscroll-contain p-1.5"
          >
            {customers.map((customer, index) => (
              <li
                key={customer.id}
                id={`${listboxId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onClick={() => select(customer)}
                onMouseEnter={() => setActiveIndex(index)}
                className={cn(
                  "flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5",
                  index === activeIndex && "bg-accent-wash",
                )}
              >
                <Avatar name={customer.name} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-label text-ink">{customer.name}</span>
                  <span className="block truncate text-caption text-ink-tertiary">{customer.address}</span>
                </span>
                <span className="shrink-0 text-caption tabular-nums text-ink-secondary">
                  {formatPhone(customer.phone)}
                </span>
              </li>
            ))}
          </ul>

          {!loading && result?.error && <p className="px-4 pb-3 text-sm text-due">{result.error}</p>}
          {!loading && !result?.error && customers.length === 0 && (
            <p className="px-4 pb-3 pt-1 text-sm text-ink-secondary">
              {searchKey ? <>No customer matches “{searchKey}”.</> : "No customers yet."}
            </p>
          )}
          <div className="border-t border-divider p-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCreateNew(query.trim());
              }}
              className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-xl px-2.5 text-left text-label text-accent transition-colors duration-150 hover:bg-accent-wash"
            >
              <UserPlusIcon aria-hidden className="size-[18px]" />
              <span className="min-w-0 truncate">
                {query.trim() ? <>Create “{query.trim()}” as a new customer</> : "Create new customer"}
              </span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <p id={errorId} className="mt-2 text-caption text-due">
          {error}
        </p>
      )}
    </div>
  );
}
