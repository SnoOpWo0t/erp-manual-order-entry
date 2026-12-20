"use client";

import { useId } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { MAX_ORDER_LINES } from "@/lib/constants";
import { formatBDT } from "@/lib/money";
import type { Product } from "@/types/domain";
import type { DraftAction, DraftLine, EvaluatedLine } from "./order-draft";

interface LineItemsEditorProps {
  lines: DraftLine[];
  evaluated: EvaluatedLine[];
  products: Product[];
  productsLoading: boolean;
  /** Show "required"-type errors (missing product, empty qty) only after a submit attempt. */
  showAllErrors: boolean;
  /** Errors returned by the server for a specific line, keyed by line key. */
  serverErrors: Record<number, string>;
  dispatch: (action: DraftAction) => void;
}

const GRID =
  "sm:grid sm:grid-cols-[minmax(0,1fr)_64px_104px_80px_112px_36px] sm:items-start sm:gap-3";

function productOptionLabel(product: Product): string {
  return `${product.title} (${product.stock === 0 ? "out of stock" : `${product.stock} in stock`})`;
}

function RemoveLineButton({ index, onRemove, className }: { index: number; onRemove: () => void; className?: string }) {
  return (
    <Button
      size="sm"
      variant="quiet-danger"
      aria-label={`Remove line ${index + 1}`}
      title="Remove line"
      onClick={onRemove}
      className={cn("size-9 px-0", className)}
    >
      <svg aria-hidden viewBox="0 0 16 16" fill="none" className="size-4">
        <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </Button>
  );
}

export function LineItemsEditor({
  lines,
  evaluated,
  products,
  productsLoading,
  showAllErrors,
  serverErrors,
  dispatch,
}: LineItemsEditorProps) {
  const baseId = useId();
  const usedProductIds = new Set(lines.map((line) => line.productId).filter((id) => id !== null));
  const availableToAdd = products.some((product) => product.stock > 0 && !usedProductIds.has(product.id));

  return (
    <div>
      {/* Column headings (desktop) */}
      <div
        aria-hidden
        className={cn(
          GRID,
          "hidden border-b border-rule pb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-ink-tertiary sm:grid",
        )}
      >
        <span>Product</span>
        <span className="text-right">In stock</span>
        <span className="text-right">Unit price</span>
        <span>Qty</span>
        <span className="text-right">Subtotal</span>
        <span />
      </div>

      <ol className="divide-y divide-rule-soft">
        {lines.map((line, index) => {
          const result = evaluated[index];
          const product = result.product;
          const productSelectId = `${baseId}-product-${line.key}`;
          const qtyId = `${baseId}-qty-${line.key}`;
          const errorId = `${baseId}-error-${line.key}`;

          const alwaysShown = result.issue === "exceeds-stock" || result.issue === "out-of-stock";
          const qtyTyped = line.quantity.trim() !== "";
          const visibleIssue =
            serverErrors[line.key] ??
            (alwaysShown ||
            showAllErrors ||
            (result.issue === "invalid-quantity" && qtyTyped)
              ? result.message
              : null);
          const productInvalid = visibleIssue !== null && result.issue === "missing-product";
          const qtyInvalid =
            visibleIssue !== null &&
            (result.issue === "invalid-quantity" || result.issue === "exceeds-stock" || Boolean(serverErrors[line.key]));

          return (
            <li key={line.key} className={cn(GRID, "grid grid-cols-2 gap-x-3 gap-y-2 py-3")}>
              {/* Product */}
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor={productSelectId} className="sr-only">
                  Product for line {index + 1}
                </label>
                <div className="flex items-start gap-2">
                  <select
                    id={productSelectId}
                    value={line.productId ?? ""}
                    disabled={productsLoading && products.length === 0}
                    aria-invalid={productInvalid || undefined}
                    aria-describedby={visibleIssue ? errorId : undefined}
                    onChange={(event) =>
                      dispatch({
                        type: "setLineProduct",
                        key: line.key,
                        productId: event.target.value ? Number(event.target.value) : null,
                      })
                    }
                    className="control h-9 min-w-0 flex-1 truncate pl-3 pr-8 text-sm"
                  >
                    <option value="">
                      {productsLoading && products.length === 0 ? "Loading products…" : "Select a product…"}
                    </option>
                    {products.map((option) => {
                      const takenElsewhere = option.id !== line.productId && usedProductIds.has(option.id);
                      return (
                        <option
                          key={option.id}
                          value={option.id}
                          disabled={(option.stock === 0 && option.id !== line.productId) || takenElsewhere}
                        >
                          {productOptionLabel(option)}
                          {takenElsewhere ? " (already added)" : ""}
                        </option>
                      );
                    })}
                  </select>
                  <RemoveLineButton
                    index={index}
                    onRemove={() => dispatch({ type: "removeLine", key: line.key })}
                    className="sm:hidden"
                  />
                </div>
                {product && (
                  <p className="mt-1 font-mono text-[11px] text-ink-tertiary">{product.sku}</p>
                )}
                {visibleIssue && (
                  <p id={errorId} className="mt-1.5 text-[12px] font-medium text-due">
                    {visibleIssue}
                  </p>
                )}
              </div>

              {/* Available stock (read-only) */}
              <div className="flex flex-col sm:items-end sm:pt-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-tertiary sm:sr-only">
                  In stock
                </span>
                <output
                  aria-label={`Available stock for line ${index + 1}`}
                  className={cn(
                    "font-mono text-sm tabular-nums",
                    product?.stock === 0 ? "text-due" : "text-ink",
                  )}
                >
                  {product ? product.stock : "—"}
                </output>
                {product && result.remainingStock !== null && product.stock > 0 && (
                  <span
                    className={cn(
                      "font-mono text-[11px] tabular-nums",
                      result.remainingStock < 0 ? "text-due" : "text-ink-tertiary",
                    )}
                  >
                    {result.remainingStock < 0 ? `${-result.remainingStock} short` : `${result.remainingStock} left`}
                  </span>
                )}
              </div>

              {/* Unit price (read-only, from DB) */}
              <div className="flex flex-col items-end sm:pt-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-tertiary sm:sr-only">
                  Unit price
                </span>
                <output
                  aria-label={`Unit price for line ${index + 1}`}
                  className="font-mono text-sm tabular-nums text-ink-secondary"
                >
                  {product ? formatBDT(product.unitPrice) : "—"}
                </output>
              </div>

              {/* Quantity */}
              <div className="flex flex-col">
                <label
                  htmlFor={qtyId}
                  className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-tertiary sm:sr-only"
                >
                  Qty<span className="sr-only"> for line {index + 1}</span>
                </label>
                <input
                  id={qtyId}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={product?.stock || undefined}
                  step={1}
                  value={line.quantity}
                  disabled={!product || product.stock === 0}
                  aria-invalid={qtyInvalid || undefined}
                  aria-describedby={visibleIssue ? errorId : undefined}
                  onChange={(event) =>
                    dispatch({ type: "setLineQuantity", key: line.key, quantity: event.target.value })
                  }
                  className="control h-9 px-2.5 font-mono text-sm tabular-nums"
                />
              </div>

              {/* Line subtotal (read-only) */}
              <div className="flex flex-col items-end sm:pt-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-ink-tertiary sm:sr-only">
                  Subtotal
                </span>
                <output
                  aria-label={`Subtotal for line ${index + 1}`}
                  className={cn(
                    "font-mono text-sm font-medium tabular-nums",
                    result.issue ? "text-ink-muted" : "text-ink",
                  )}
                >
                  {product && result.quantity !== null ? formatBDT(result.lineTotal) : "—"}
                </output>
              </div>

              {/* Remove (desktop column; on mobile it sits beside the product) */}
              <div className="hidden justify-end sm:flex">
                <RemoveLineButton index={index} onRemove={() => dispatch({ type: "removeLine", key: line.key })} />
              </div>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3">
        <Button
          size="sm"
          onClick={() => dispatch({ type: "addLine" })}
          disabled={lines.length >= MAX_ORDER_LINES || (!productsLoading && !availableToAdd)}
        >
          <span aria-hidden className="text-base leading-none">+</span>
          Add item
        </Button>
        {!productsLoading && !availableToAdd && (
          <p className="text-[12px] text-ink-tertiary">Every in-stock product is already on this order.</p>
        )}
      </div>
    </div>
  );
}
