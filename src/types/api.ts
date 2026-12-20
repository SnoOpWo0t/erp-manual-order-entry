/** Envelope for every successful JSON response. */
export interface ApiSuccess<T> {
  data: T;
}

export type ApiErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_JSON"
  | "NOT_FOUND"
  | "DUPLICATE_PHONE"
  | "INSUFFICIENT_STOCK"
  | "INTERNAL_ERROR";

/** Per-product detail returned with INSUFFICIENT_STOCK (409). */
export interface StockIssue {
  productId: number;
  title: string;
  requested: number;
  available: number;
}

export interface ApiErrorPayload {
  code: ApiErrorCode;
  message: string;
  /** Field path (e.g. "phone", "items.0.quantity") → messages */
  fieldErrors?: Record<string, string[]>;
  stockIssues?: StockIssue[];
}

/** Envelope for every error JSON response. */
export interface ApiErrorBody {
  error: ApiErrorPayload;
}
