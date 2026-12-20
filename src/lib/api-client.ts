import type { ApiErrorBody, ApiErrorCode, ApiSuccess, StockIssue } from "@/types/api";

export type ClientErrorCode = ApiErrorCode | "NETWORK_ERROR";

/** Error thrown by apiRequest for any non-2xx response or network failure. */
export class ApiClientError extends Error {
  readonly status: number;
  readonly code: ClientErrorCode;
  readonly fieldErrors: Record<string, string[]>;
  readonly stockIssues: StockIssue[];

  constructor(
    status: number,
    code: ClientErrorCode,
    message: string,
    fieldErrors: Record<string, string[]> = {},
    stockIssues: StockIssue[] = [],
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.stockIssues = stockIssues;
  }
}

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  return (
    typeof value === "object" &&
    value !== null &&
    "error" in value &&
    typeof value.error === "object" &&
    value.error !== null &&
    "message" in value.error
  );
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  signal?: AbortSignal;
}

/** Typed JSON fetch against our API; unwraps `{ data }` or throws ApiClientError. */
export async function apiRequest<T>(url: string, { method = "GET", body, signal }: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      signal,
      cache: "no-store",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      "Could not reach the server. Check your connection and try again.",
    );
  }

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = isApiErrorBody(payload) ? payload.error : null;
    throw new ApiClientError(
      response.status,
      error?.code ?? "INTERNAL_ERROR",
      error?.message ?? `Request failed with status ${response.status}.`,
      error?.fieldErrors,
      error?.stockIssues,
    );
  }

  return (payload as ApiSuccess<T>).data;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}
