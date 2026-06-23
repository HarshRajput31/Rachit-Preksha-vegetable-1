import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as dashboardController from "./dashboard.controller.js";

/**
 * Dashboard router, mounted under `/api/dashboard` in `app.ts`.
 *
 *  - `GET /metrics` — aggregated admin dashboard metrics (admin only).
 */
export const dashboardRouter: Router = Router();

dashboardRouter.use(requireAuth, requireRole("ADMIN"));

dashboardRouter.get("/metrics", dashboardController.metrics);

export default dashboardRouter;
