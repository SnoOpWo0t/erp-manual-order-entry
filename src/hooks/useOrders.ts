"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest, errorMessage, isAbortError } from "@/lib/api-client";
import type { PaymentStatus } from "@/lib/constants";
import type { OrderListItem } from "@/types/domain";

export interface OrdersQuery {
  search: string;
  paymentStatus: PaymentStatus | "";
}

interface OrdersResult {
  key: string;
  orders: OrderListItem[];
  error: string | null;
}

/**
 * Fetches GET /api/orders for the given filters. Stale responses are aborted,
 * and the previous rows stay on screen while a new query loads.
 */
export function useOrders({ search, paymentStatus }: OrdersQuery) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<OrdersResult | null>(null);
  const key = JSON.stringify([search, paymentStatus, version]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (paymentStatus) params.set("paymentStatus", paymentStatus);

    apiRequest<OrderListItem[]>(`/api/orders?${params}`, { signal: controller.signal })
      .then((orders) => setResult({ key, orders, error: null }))
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        setResult((previous) => ({ key, orders: previous?.orders ?? [], error: errorMessage(error) }));
      });
    return () => controller.abort();
  }, [key, search, paymentStatus]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  return {
    orders: result?.orders ?? [],
    initialLoading: result === null,
    loading: result?.key !== key,
    error: result?.error ?? null,
    reload,
  };
}
