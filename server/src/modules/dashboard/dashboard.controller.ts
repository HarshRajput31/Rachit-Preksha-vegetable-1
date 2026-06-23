import type { NextFunction, Request, Response } from "express";
import * as dashboardService from "./dashboard.service.js";

/**
 * Dashboard controller (admin only).
 *
 *  - `metrics` — returns the aggregated dashboard figures.
 */
export async function metrics(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await dashboardService.getMetrics();
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
