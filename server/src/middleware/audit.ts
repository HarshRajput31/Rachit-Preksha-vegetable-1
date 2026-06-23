import type { RequestHandler } from "express";
import { auditService } from "../services/audit-service.js";

/**
 * Audit logging middleware.
 *
 * `audit(action, entity)` registers a `res.on("finish")` hook that appends a
 * single `AuditLog` entry once the response completes, but only when:
 *  - the response succeeded (`statusCode < 400`), and
 *  - the actor is an authenticated ADMIN.
 *
 * The affected entity id is resolved from `res.locals.entityId` (set by the
 * controller for create operations where the id is generated server-side) and
 * falls back to `req.params.id`. The request body is captured as metadata.
 *
 * Writes are delegated to `auditService.record`, which is best-effort and
 * never throws, so audit logging cannot break the request (Requirement 11.7).
 */
export const audit =
  (action: string, entity: string): RequestHandler =>
  (req, res, next) => {
    res.on("finish", () => {
      if (res.statusCode >= 400) return;
      if (req.user?.role !== "ADMIN") return;

      const entityId =
        (res.locals.entityId as string | undefined) ?? req.params.id ?? "";

      void auditService.record({
        actorId: req.user.id,
        action,
        entity,
        entityId,
        metadata: { body: req.body },
      });
    });

    next();
  };
