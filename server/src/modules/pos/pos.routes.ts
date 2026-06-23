import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { audit } from "../../middleware/audit.js";
import * as posController from "./pos.controller.js";
import {
  createSaleSchema,
  listSalesQuerySchema,
  saleIdParamSchema,
} from "./pos.schemas.js";

/**
 * POS router, mounted under `/api/pos` in `app.ts`. All endpoints are admin
 * only.
 *
 *  - `POST /sales`               — record a walk-in sale (audited).
 *  - `GET  /sales`               — list sales (optional `from`/`to` range).
 *  - `GET  /sales/:id`           — sale detail with items.
 *  - `GET  /sales/:id/invoice.pdf` — stream the PDF invoice.
 */
export const posRouter: Router = Router();

posRouter.use(requireAuth, requireRole("ADMIN"));

posRouter.post(
  "/sales",
  validate({ body: createSaleSchema }),
  audit("CREATE", "POSSale"),
  posController.createSale,
);

posRouter.get(
  "/sales",
  validate({ query: listSalesQuerySchema }),
  posController.list,
);

posRouter.get(
  "/sales/:id",
  validate({ params: saleIdParamSchema }),
  posController.getById,
);

posRouter.get(
  "/sales/:id/invoice.pdf",
  validate({ params: saleIdParamSchema }),
  posController.invoice,
);

export default posRouter;
