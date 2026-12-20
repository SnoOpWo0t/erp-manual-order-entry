"use client";

import { MinusIcon, PackageIcon, PlusIcon, TrashIcon, WarningCircleIcon } from "@phosphor-icons/react";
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
  "sm:grid sm:grid-cols-[minmax(0,1fr)_4rem_6rem_7.5rem_6.5rem_2.5rem] sm:items-start sm:gap-x-3";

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
      className={cn("size-10 px-0 sm:size-10", className)}
    >
      <TrashIcon aria-hidden className="size-[18px]" />
    </Button>
  );
}

/**
 * Stock gauge: how much of the available stock this line takes.
 * Width never animates; the fill scales on the X axis.
 */
function StockGauge({ quantity, stock }: { quantity: number; stock: number }) {
  const ratio = stock > 0 ? Math.min(quantity / stock, 1) : 1;
  const over = quantity > stock;
  const tight = !over && stock - quantity <= Math.max(1, Math.floor(stock * 0.2));
  return (
    <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-surface-hover">
      <div
        className={cn(
          "h-full origin-left rounded-full transition-[transform,background-color] duration-200 ease-standard",
          over ? "bg-due-strong" : tight ? "bg-partial-strong" : "bg-accent",
        )}
        style={{ transform: `scaleX(${ratio})` }}
      />
    </div>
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
      <div aria-hidden className={cn(GRID, "hidden border-b border-divider pb-2 text-caption text-ink-tertiary sm:grid")}>
        <span>Product</span>
        <span className="text-right">In stock</span>
        <span className="text-right">Unit price</span>
        <span className="text-center">Quantity</span>
        <span className="text-right">Subtotal</span>
        <span />
      </div>

      <ol className="divide-y divide-divider">
        {lines.map((line, index) => {
          const result = evaluated[index];
          const product = result.product;
          const productSelectId = `${baseId}-product-${line.key}`;
          const qtyId = `${baseId}-qty-${line.key}`;
          const errorId = `${baseId}-error-${line.key}`;
          const remove = () => dispatch({ type: "removeLine", key: line.key });

          const alwaysShown = result.issue === "exceeds-stock" || result.issue === "out-of-stock";
          const qtyTyped = line.quantity.trim() !== "";
          const visibleIssue =
            serverErrors[line.key] ??
            (alwaysShown || showAllErrors || (result.issue === "invalid-quantity" && qtyTyped)
              ? result.message
              : null);
          const productInvalid = visibleIssue !== null && result.issue === "missing-product";
          const qtyInvalid =
            visibleIssue !== null &&
            (result.issue === "invalid-quantity" || result.issue === "exceeds-stock" || Boolean(serverErrors[line.key]));

          const qtyNumber = result.quantity ?? 0;
          const stepDisabled = !product || product.stock === 0;
          const setQty = (next: number) =>
            dispatch({ type: "setLineQuantity", key: line.key, quantity: String(Math.max(1, next)) });

          return (
            <li
              key={line.key}
              className={cn(
                "animate-row-in py-4 transition-colors duration-150",
                visibleIssue && "-mx-3 bg-due-wash/60 px-3",
              )}
            >
              <div className={cn(GRID, "grid grid-cols-2 gap-x-3 gap-y-3")}>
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
                      className="control h-11 min-w-0 flex-1 truncate pl-3 sm:h-10"
                    >
                      <option value="">
                        {productsLoading && products.length === 0 ? "Loading products…" : "Select a product"}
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
                            {takenElsewhere ? ", already added" : ""}
                          </option>
                        );
                      })}
                    </select>
                    <RemoveLineButton index={index} onRemove={remove} className="sm:hidden" />
                  </div>
                  {product ? (
                    <div className="mt-2 flex items-center gap-3">
                      <span className="shrink-0 text-caption tabular-nums text-ink-tertiary">{product.sku}</span>
                      {product.stock > 0 && <StockGauge quantity={qtyNumber} stock={product.stock} />}
                      {product.stock > 0 && result.remainingStock !== null && (
                        <span
                          className={cn(
                            "shrink-0 text-caption tabular-nums",
                            result.remainingStock < 0 ? "font-semibold text-due" : "text-ink-tertiary",
                          )}
                        >
                          {result.remainingStock < 0 ? `${-result.remainingStock} short` : `${result.remainingStock} left`}
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2 flex items-center gap-1.5 text-caption text-ink-tertiary">
                      <PackageIcon aria-hidden className="size-3.5" />
                      Stock and price fill in from the catalogue
                    </p>
                  )}
                </div>

                {/* Available stock (read-only) */}
                <div className="flex flex-col sm:items-end sm:pt-2.5">
                  <span className="text-caption text-ink-tertiary sm:sr-only">In stock</span>
                  <output
                    aria-label={`Available stock for line ${index + 1}`}
                    className={cn("text-label tabular-nums", product?.stock === 0 ? "text-due" : "text-ink")}
                  >
                    {product ? product.stock : "–"}
                  </output>
                </div>

                {/* Unit price (read-only, from DB) */}
                <div className="flex flex-col items-end sm:pt-2.5">
                  <span className="text-caption text-ink-tertiary sm:sr-only">Unit price</span>
                  <output
                    aria-label={`Unit price for line ${index + 1}`}
                    className="text-sm tabular-nums text-ink-secondary"
                  >
                    {product ? formatBDT(product.unitPrice) : "–"}
                  </output>
                </div>

                {/* Quantity stepper */}
                <div className="flex flex-col gap-1">
                  <label htmlFor={qtyId} className="text-caption text-ink-tertiary sm:sr-only">
                    Qty<span className="sr-only"> for line {index + 1}</span>
                  </label>
                  <div
                    className={cn(
                      "flex h-11 items-center rounded-[10px] border bg-control sm:h-10",
                      qtyInvalid ? "border-due" : "border-control-border",
                      stepDisabled && "bg-surface-subtle",
                    )}
                  >
                    <button
                      type="button"
                      aria-label={`Decrease quantity for line ${index + 1}`}
                      disabled={stepDisabled || qtyNumber <= 1}
                      onClick={() => setQty(qtyNumber - 1)}
                      className="grid h-full w-10 shrink-0 cursor-pointer place-items-center rounded-l-[9px] text-ink-secondary transition-colors duration-150 hover:bg-surface-hover hover:text-ink active:bg-surface-pressed disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent sm:w-9"
                    >
                      <MinusIcon aria-hidden weight="bold" className="size-3.5" />
                    </button>
                    <input
                      id={qtyId}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={product?.stock || undefined}
                      step={1}
                      value={line.quantity}
                      disabled={stepDisabled}
                      aria-invalid={qtyInvalid || undefined}
                      aria-describedby={visibleIssue ? errorId : undefined}
                      onChange={(event) =>
                        dispatch({ type: "setLineQuantity", key: line.key, quantity: event.target.value })
                      }
                      className="h-full w-full min-w-0 bg-transparent text-center text-base font-semibold tabular-nums text-ink outline-none disabled:cursor-not-allowed disabled:text-ink-tertiary sm:text-sm"
                    />
                    <button
                      type="button"
                      aria-label={`Increase quantity for line ${index + 1}`}
                      disabled={stepDisabled || qtyNumber >= (product?.stock ?? 0)}
                      onClick={() => setQty(qtyNumber + 1)}
                      className="grid h-full w-10 shrink-0 cursor-pointer place-items-center rounded-r-[9px] text-ink-secondary transition-colors duration-150 hover:bg-surface-hover hover:text-ink active:bg-surface-pressed disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent sm:w-9"
                    >
                      <PlusIcon aria-hidden weight="bold" className="size-3.5" />
                    </button>
                  </div>
                </div>

                {/* Line subtotal (read-only) */}
                <div className="flex flex-col items-end sm:pt-2.5">
                  <span className="text-caption text-ink-tertiary sm:sr-only">Subtotal</span>
                  <output
                    aria-label={`Subtotal for line ${index + 1}`}
                    className={cn(
                      "text-label font-semibold tabular-nums",
                      result.issue ? "text-ink-tertiary line-through decoration-ink-tertiary/50" : "text-ink",
                    )}
                  >
                    {product && result.quantity !== null ? formatBDT(result.lineTotal) : "–"}
                  </output>
                </div>

                {/* Remove (desktop column; on mobile it sits beside the product) */}
                <div className="hidden justify-end sm:flex">
                  <RemoveLineButton index={index} onRemove={remove} />
                </div>
              </div>

              {visibleIssue && (
                <p id={errorId} className="mt-2.5 flex items-center gap-1.5 text-caption text-due">
                  <WarningCircleIcon aria-hidden weight="fill" className="size-3.5 shrink-0" />
                  {visibleIssue}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <div className="mt-2 flex flex-wrap items-center gap-3 border-t border-divider pt-4">
        <Button
          variant="secondary"
          onClick={() => dispatch({ type: "addLine" })}
          disabled={lines.length >= MAX_ORDER_LINES || (!productsLoading && !availableToAdd)}
        >
          <PlusIcon aria-hidden weight="bold" className="size-4" />
          Add item
        </Button>
        {!productsLoading && !availableToAdd && (
          <p className="text-caption text-ink-tertiary">Every in-stock product is already on this order.</p>
        )}
      </div>
    </div>
  );
}
