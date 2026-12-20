import "server-only";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import type { z } from "zod";
import { toFieldErrors } from "@/lib/validation";
import type { ApiErrorBody, ApiErrorCode, ApiErrorPayload, ApiSuccess } from "@/types/api";

/** An error that maps directly onto an HTTP response. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly extra: Omit<ApiErrorPayload, "code" | "message">;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    extra: Omit<ApiErrorPayload, "code" | "message"> = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function ok<T>(data: T, status: 200 | 201 = 200): NextResponse<ApiSuccess<T>> {
  return NextResponse.json({ data }, { status });
}

function errorResponse(error: ApiError): NextResponse<ApiErrorBody> {
  return NextResponse.json(
    { error: { code: error.code, message: error.message, ...error.extra } },
    { status: error.status },
  );
}

/** Parse the JSON body, turning malformed JSON into a 400. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
}

/** Validate `input` against `schema` or throw a 400 with per-field messages. */
export function parseOrThrow<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ApiError(400, "VALIDATION_ERROR", "Some fields are invalid.", {
      fieldErrors: toFieldErrors(result.error),
    });
  }
  return result.data;
}

/** Shape of errors raised by node-postgres (SQLSTATE in `code`). */
interface PgError {
  code: string;
  constraint?: string;
}

function isPgError(error: unknown): error is PgError {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    /^[0-9A-Z]{5}$/.test(error.code)
  );
}

/**
 * Translate known database constraint violations into client errors.
 * These are a safety net: the services validate first, but constraints
 * also protect against races between concurrent requests.
 */
function fromPgError(error: PgError): ApiError | null {
  if (error.code === "23505" && error.constraint === "customers_phone_key") {
    return new ApiError(409, "DUPLICATE_PHONE", "A customer with this phone number already exists.", {
      fieldErrors: { phone: ["This phone number is already registered."] },
    });
  }
  if (error.code === "23514" && error.constraint === "products_stock_check") {
    return new ApiError(409, "INSUFFICIENT_STOCK", "Not enough stock to fulfil this order.");
  }
  if (error.code === "23503") {
    return new ApiError(404, "NOT_FOUND", "A referenced record no longer exists.");
  }
  return null;
}

export function handleRouteError(error: unknown): NextResponse<ApiErrorBody> {
  if (error instanceof ApiError) return errorResponse(error);
  if (isPgError(error)) {
    const mapped = fromPgError(error);
    if (mapped) return errorResponse(mapped);
  }
  console.error("[api] unexpected error", error);
  return errorResponse(
    new ApiError(500, "INTERNAL_ERROR", "Something went wrong. Please try again."),
  );
}

/** Wrap a route handler so every thrown error becomes a JSON error response. */
export function withErrorHandling<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>,
): (...args: Args) => Promise<Response> {
  return async (...args: Args) => {
    try {
      return await handler(...args);
    } catch (error) {
      // Let Next.js internal control-flow errors (e.g. from connection()) pass through.
      unstable_rethrow(error);
      return handleRouteError(error);
    }
  };
}
