import type { NextFunction, Request, Response } from "express";
import { badRequest, unauthorized } from "../../utils/errors.js";
import * as ordersService from "./orders.service.js";
import type { Requester, UploadedFile } from "./orders.service.js";

/**
 * Orders controllers.
 *
 * Customers create orders (cart/text/voice/photo) and read their own; admins
 * read all and advance status. Validated input comes from `orders.schemas`;
 * business logic and transactions live in `orders.service`.
 */

function requireUser(req: Request): Requester {
  if (!req.user) throw unauthorized("Authentication required");
  return { id: req.user.id, role: req.user.role };
}

function fileFromRequest(req: Request): UploadedFile {
  if (!req.file) throw badRequest("No file provided");
  return { buffer: req.file.buffer, mimetype: req.file.mimetype, size: req.file.size };
}

export async function createCart(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const order = await ordersService.createCartOrder(user.id, req.body);
    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
}

export async function createText(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const order = await ordersService.createTextOrder(user.id, req.body.textContent);
    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
}

export async function createVoice(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const order = await ordersService.createVoiceOrder(user.id, fileFromRequest(req));
    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
}

export async function createPhoto(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const order = await ordersService.createPhotoOrder(user.id, fileFromRequest(req));
    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
}

export async function list(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const orders = await ordersService.list(user, req.query as never);
    res.status(200).json({ orders });
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const order = await ordersService.getById(req.params.id, user);
    res.status(200).json({
      order,
      items: order.items,
      attachments: order.attachments,
      tracking: order.tracking,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    requireUser(req);
    // Expose the entity id so the audit middleware records this mutation.
    res.locals.entityId = req.params.id;
    const order = await ordersService.updateStatus(
      req.params.id,
      req.body.status,
      req.body.note,
    );
    res.status(200).json({ order });
  } catch (err) {
    next(err);
  }
}

export async function getTracking(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = requireUser(req);
    const tracking = await ordersService.getTracking(req.params.id, user);
    res.status(200).json({ tracking });
  } catch (err) {
    next(err);
  }
}

export async function getAttachment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    requireUser(req);
    const result = await ordersService.getAttachmentUrl(req.params.id);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
