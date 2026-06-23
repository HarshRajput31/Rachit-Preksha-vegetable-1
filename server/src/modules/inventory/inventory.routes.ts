import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as inventoryController from "./inventory.controller.js";

/**
 * Inventory router, mounted under `/api/inventory` in `app.ts`.
 *
 *  - `GET /`       — full catalog with derived stock status (admin).
 *  - `GET /alerts` — low-stock / out-of-stock partition (admin).
 */
export const inventoryRouter: Router = Router();

inventoryRouter.use(requireAuth, requireRole("ADMIN"));

inventoryRouter.get("/", inventoryController.list);
inventoryRouter.get("/alerts", inventoryController.alerts);

export default inventoryRouter;
