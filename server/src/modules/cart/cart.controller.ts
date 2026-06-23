import type { NextFunction, Request, Response } from "express";
import { unauthorized } from "../../utils/errors.js";
import * as cartService from "./cart.service.js";

/**
 * Cart controllers.
 *
 * All operations act on the authenticated customer's own cart. Validated input
 * comes from `cart.schemas`; persistence lives in `cart.service`.
 */

export async function getCart(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const cart = await cartService.getCart(req.user.id);
    res.status(200).json({ items: cart.items });
  } catch (err) {
    next(err);
  }
}

export async function addItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const { vegetableId, quantityKg } = req.body;
    const cart = await cartService.addItem(req.user.id, vegetableId, quantityKg);
    res.status(200).json({ cart });
  } catch (err) {
    next(err);
  }
}

export async function updateItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const cart = await cartService.updateItem(
      req.user.id,
      req.params.vegetableId,
      req.body.quantityKg,
    );
    res.status(200).json({ cart });
  } catch (err) {
    next(err);
  }
}

export async function removeItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const cart = await cartService.removeItem(req.user.id, req.params.vegetableId);
    res.status(200).json({ cart });
  } catch (err) {
    next(err);
  }
}
