import type { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma.js";
import { logger } from "../config/logger.js";

/**
 * Audit service.
 *
 * Centralizes writing `AuditLog` rows for admin create/update/delete actions
 * (Requirement 11.7). Modules either call `record(...)` directly or rely on the
 * `audit()` middleware (see `middleware/audit.ts`), which delegates here.
 *
 * Audit writes are best-effort: a failure to record an audit entry must never
 * break the underlying business operation, so errors are logged and swallowed.
 */

export interface AuditRecordInput {
  /** The admin user performing the action. */
  actorId: string;
  /** Action verb: "CREATE" | "UPDATE" | "DELETE". */
  action: string;
  /** Entity name, e.g. "Vegetable", "Order", "User", "POSSale". */
  entity: string;
  /** The affected entity's id. */
  entityId: string;
  /** Optional structured context (e.g. changed fields, request body). */
  metadata?: Record<string, unknown>;
}

/** Persists a single audit log entry. Never throws. */
export async function record(input: AuditRecordInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId,
        metadata: (input.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  } catch (err) {
    logger.error("Failed to record audit log entry", {
      action: input.action,
      entity: input.entity,
      entityId: input.entityId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export const auditService = { record };
