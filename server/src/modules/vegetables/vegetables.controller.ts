import type { NextFunction, Request, Response } from "express";
import { unauthorized } from "../../utils/errors.js";
import { auditService } from "../../services/audit-service.js";
import * as vegetablesService from "./vegetables.service.js";
import type { UploadedFile } from "./vegetables.service.js";

/**
 * Vegetable catalog controllers.
 *
 * Public read endpoints (`list`, `getById`) and admin mutations (`create`,
 * `update`, `remove`). Admin mutations record an AuditLog entry through the
 * shared `auditService` (Task 8.2).
 */

function fileFromRequest(req: Request): UploadedFile | undefined {
  return req.file ? { buffer: req.file.buffer, mimetype: req.file.mimetype } : undefined;
}

async function recordAudit(
  actorId: string,
  action: "CREATE" | "UPDATE" | "DELETE",
  entityId: string,
  metadata: Record<string, unknown>,
): Promise<void> {
  await auditService.record({ actorId, action, entity: "Vegetable", entityId, metadata });
}

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await vegetablesService.list(req.query as never);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const vegetable = await vegetablesService.getById(req.params.id);
    res.status(200).json({ vegetable });
  } catch (err) {
    next(err);
  }
}

export async function create(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const vegetable = await vegetablesService.create(req.body, fileFromRequest(req));
    await recordAudit(req.user.id, "CREATE", vegetable.id, { name: vegetable.name });
    res.status(201).json({ vegetable });
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const vegetable = await vegetablesService.update(
      req.params.id,
      req.body,
      fileFromRequest(req),
    );
    await recordAudit(req.user.id, "UPDATE", vegetable.id, { fields: Object.keys(req.body) });
    res.status(200).json({ vegetable });
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const { id } = req.params;
    await vegetablesService.remove(id);
    await recordAudit(req.user.id, "DELETE", id, {});
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
