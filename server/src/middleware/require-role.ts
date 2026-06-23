import type { RequestHandler } from "express";
import type { Role } from "@prisma/client";
import { forbidden, unauthorized } from "../utils/errors.js";

/**
 * Role-Based Access Control middleware factory.
 *
 * `requireRole("ADMIN")` (or several roles) permits the request only when the
 * authenticated user's role is in the allowed set. Must run after
 * `requireAuth`; if `req.user` is absent it fails closed with 401. A
 * disallowed role yields 403.
 */
export const requireRole =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) {
      next(unauthorized("Authentication required"));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(forbidden("Insufficient permissions"));
      return;
    }
    next();
  };
