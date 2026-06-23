import type { NextFunction, Request, Response } from "express";
import * as inventoryService from "./inventory.service.js";

/**
 * Inventory controllers (admin only).
 *
 *  - `list`   — every vegetable with its derived stock status.
 *  - `alerts` — vegetables partitioned into `lowStock` / `outOfStock`.
 */

export async function list(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const items = await inventoryService.list();
    res.status(200).json({ items });
  } catch (err) {
    next(err);
  }
}

export async function alerts(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await inventoryService.alerts();
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
