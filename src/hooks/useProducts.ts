"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest, errorMessage, isAbortError } from "@/lib/api-client";
import type { Product } from "@/types/domain";

interface ProductsResult {
  version: number;
  products: Product[];
  error: string | null;
}

/**
 * Live product catalogue with stock levels. Re-fetches whenever `reload()` is
 * called and whenever the page becomes visible again (effects re-run when
 * <Activity> reveals a preserved route), so stock never goes stale.
 */
export function useProducts() {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<ProductsResult | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest<Product[]>("/api/products", { signal: controller.signal })
      .then((products) => setResult({ version, products, error: null }))
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        setResult((previous) => ({
          version,
          products: previous?.products ?? [],
          error: errorMessage(error),
        }));
      });
    return () => controller.abort();
  }, [version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  return {
    products: result?.products ?? [],
    /** True until the first response arrives. */
    initialLoading: result === null,
    /** True while any request (including a reload) is in flight. */
    refreshing: result?.version !== version,
    error: result?.error ?? null,
    reload,
  };
}
