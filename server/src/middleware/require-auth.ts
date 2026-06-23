import type { RequestHandler } from "express";
import { verifyAccessToken } from "../services/token-service.js";
import { unauthorized } from "../utils/errors.js";

/**
 * Authentication middleware.
 *
 * Extracts the Bearer access token from the `Authorization` header, verifies
 * it, and attaches `{ id, role }` to `req.user`. Any missing/invalid/expired
 * token results in a 401 (forwarded to the central error handler).
 */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer ")) {
    next(unauthorized("Missing or malformed Authorization header"));
    return;
  }

  const token = header.slice("Bearer ".length).trim();

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch (err) {
    next(err);
  }
};
