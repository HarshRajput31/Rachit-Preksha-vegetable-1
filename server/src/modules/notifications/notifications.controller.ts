import type { NextFunction, Request, Response } from "express";
import { unauthorized } from "../../utils/errors.js";
import * as notificationsService from "./notifications.service.js";

/**
 * Notifications controllers.
 *
 * All operations are scoped to the authenticated user. Listing returns the
 * user's notifications newest-first; the read endpoints flip the `read` flag.
 */

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const notifications = await notificationsService.listForUser(req.user.id);
    res.status(200).json({ notifications });
  } catch (err) {
    next(err);
  }
}

export async function markRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const notification = await notificationsService.markRead(req.params.id, req.user.id);
    res.status(200).json({ notification });
  } catch (err) {
    next(err);
  }
}

export async function markAllRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const result = await notificationsService.markAllRead(req.user.id);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
