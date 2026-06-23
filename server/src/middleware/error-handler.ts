import type { ErrorRequestHandler, RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { AppError, codeForStatus, isAppError } from "../utils/errors.js";
import { logger } from "../config/logger.js";
import { isProduction } from "../config/env.js";

/**
 * Standard error JSON shape:
 *   { "error": { "code": "BAD_REQUEST", "message": "...", "details": [] } }
 */
interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

function buildBody(status: number, message: string, details?: unknown, code?: string): ErrorBody {
  const body: ErrorBody = {
    error: {
      code: code ?? codeForStatus(status),
      message,
    },
  };
  if (details !== undefined) body.error.details = details;
  return body;
}

/** 404 handler for unmatched routes — registered before the error handler. */
export const notFoundHandler: RequestHandler = (req, res) => {
  res
    .status(404)
    .json(buildBody(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

/**
 * Central error handler. Maps:
 *  - AppError            -> its own status/code/message/details
 *  - ZodError            -> 400 with structured issue details
 *  - Prisma P2002        -> 409 (unique constraint violation)
 *  - Prisma P2025        -> 404 (record not found)
 *  - everything else     -> 500 (generic message, no stack leakage in prod)
 */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // Operational application errors.
  if (isAppError(err)) {
    if (err.status >= 500) logger.error(err.message, err.details);
    res
      .status(err.status)
      .json(buildBody(err.status, err.message, err.details, err.code));
    return;
  }

  // Zod validation failures.
  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
      code: issue.code,
    }));
    res
      .status(400)
      .json(buildBody(400, "Validation failed", details, "BAD_REQUEST"));
    return;
  }

  // Known Prisma request errors.
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = (err.meta?.target as string[] | undefined)?.join(", ");
      res
        .status(409)
        .json(
          buildBody(
            409,
            target
              ? `A record with this ${target} already exists`
              : "Unique constraint violation",
            undefined,
            "CONFLICT",
          ),
        );
      return;
    }
    if (err.code === "P2025") {
      res
        .status(404)
        .json(buildBody(404, "Requested record was not found", undefined, "NOT_FOUND"));
      return;
    }
  }

  // Prisma validation errors (malformed query / bad input shape).
  if (err instanceof Prisma.PrismaClientValidationError) {
    res
      .status(400)
      .json(buildBody(400, "Invalid database query", undefined, "BAD_REQUEST"));
    return;
  }

  // Unknown / unexpected errors -> 500 without leaking internals.
  const message = err instanceof Error ? err.message : String(err);
  logger.error("Unhandled error", { message, stack: err instanceof Error ? err.stack : undefined });

  const safeMessage = isProduction ? "Internal server error" : message;
  res.status(500).json(buildBody(500, safeMessage, undefined, "INTERNAL_SERVER_ERROR"));
};

// Re-export AppError for convenience to consumers wiring up error flows.
export { AppError };
