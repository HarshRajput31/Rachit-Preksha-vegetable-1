/**
 * Application error types and HTTP status helpers.
 *
 * `AppError` carries an HTTP status code, a human-readable message, an
 * optional machine-readable `code`, and optional structured `details`
 * (e.g. Zod validation issues). The central error handler maps these to the
 * standard error JSON shape: `{ error: { code, message, details } }`.
 */

export type ErrorDetail = unknown;

/** Maps HTTP status codes to their default machine-readable error code. */
export const STATUS_CODE_MAP: Record<number, string> = {
  400: "BAD_REQUEST",
  401: "UNAUTHORIZED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT",
  422: "UNPROCESSABLE_ENTITY",
  429: "TOO_MANY_REQUESTS",
  500: "INTERNAL_SERVER_ERROR",
};

export function codeForStatus(status: number): string {
  return STATUS_CODE_MAP[status] ?? "ERROR";
}

export class AppError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: ErrorDetail;
  public readonly isOperational = true;

  constructor(
    status: number,
    message: string,
    details?: ErrorDetail,
    code?: string,
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code ?? codeForStatus(status);
    this.details = details;
    // Restore prototype chain for instanceof checks under transpilation.
    Object.setPrototypeOf(this, AppError.prototype);
    Error.captureStackTrace?.(this, AppError);
  }
}

/** Convenience constructors for the most common HTTP error statuses. */
export const badRequest = (message = "Bad request", details?: ErrorDetail) =>
  new AppError(400, message, details);

export const unauthorized = (message = "Unauthorized", details?: ErrorDetail) =>
  new AppError(401, message, details);

export const forbidden = (message = "Forbidden", details?: ErrorDetail) =>
  new AppError(403, message, details);

export const notFound = (message = "Not found", details?: ErrorDetail) =>
  new AppError(404, message, details);

export const conflict = (message = "Conflict", details?: ErrorDetail) =>
  new AppError(409, message, details);

export const tooManyRequests = (
  message = "Too many requests",
  details?: ErrorDetail,
) => new AppError(429, message, details);

export const internal = (message = "Internal server error", details?: ErrorDetail) =>
  new AppError(500, message, details);

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}
