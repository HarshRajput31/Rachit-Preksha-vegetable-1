import type { RequestHandler } from "express";
import { ZodError, type ZodTypeAny } from "zod";
import { AppError } from "../utils/errors.js";

/**
 * Zod request validation middleware.
 *
 * Accepts a schema describing any subset of `body`, `params`, and `query`.
 * Each provided sub-schema is parsed; on success the parsed (and coerced)
 * value replaces the corresponding request property so downstream handlers
 * receive typed, sanitized input. On failure the middleware short-circuits
 * with HTTP 400 and a structured `details` array.
 */
export interface ValidationSchemas {
  body?: ZodTypeAny;
  params?: ZodTypeAny;
  query?: ZodTypeAny;
}

interface ValidationIssue {
  target: "body" | "params" | "query";
  path: string;
  message: string;
  code: string;
}

function collectIssues(
  target: ValidationIssue["target"],
  error: ZodError,
): ValidationIssue[] {
  return error.issues.map((issue) => ({
    target,
    path: issue.path.join("."),
    message: issue.message,
    code: issue.code,
  }));
}

export const validate =
  (schemas: ValidationSchemas): RequestHandler =>
  (req, _res, next) => {
    const issues: ValidationIssue[] = [];

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (result.success) req.body = result.data;
      else issues.push(...collectIssues("body", result.error));
    }

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (result.success) {
        // `req.params` is a read-only getter on some Express versions; mutate
        // its keys in place rather than reassigning the object reference.
        Object.assign(req.params, result.data);
      } else {
        issues.push(...collectIssues("params", result.error));
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (result.success) {
        Object.assign(req.query, result.data);
      } else {
        issues.push(...collectIssues("query", result.error));
      }
    }

    if (issues.length > 0) {
      next(new AppError(400, "Validation failed", issues));
      return;
    }

    next();
  };
