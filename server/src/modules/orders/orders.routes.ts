import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { uploadSingle } from "../../middleware/upload.js";
import { audit } from "../../middleware/audit.js";
import * as ordersController from "./orders.controller.js";
import {
  cartOrderSchema,
  listOrdersQuerySchema,
  orderIdParamSchema,
  textOrderSchema,
  updateStatusSchema,
} from "./orders.schemas.js";

/**
 * Orders router, mounted under `/api/orders` in `app.ts`.
 *
 *  - `POST /cart|/text|/voice|/photo` — customers create orders. Voice/photo
 *    use the upload middleware (multipart `voice` / `photo`).
 *  - `GET /`, `GET /:id`, `GET /:id/tracking` — any authenticated user (own
 *    orders for customers; all for admins).
 *  - `PATCH /:id/status` — admin advances lifecycle status (audited).
 *  - `GET /:id/attachment` — admin retrieves the Cloudinary download URL.
 */
export const ordersRouter: Router = Router();

ordersRouter.post(
  "/cart",
  requireAuth,
  requireRole("CUSTOMER"),
  validate({ body: cartOrderSchema }),
  ordersController.createCart,
);

ordersRouter.post(
  "/text",
  requireAuth,
  requireRole("CUSTOMER"),
  validate({ body: textOrderSchema }),
  ordersController.createText,
);

ordersRouter.post(
  "/voice",
  requireAuth,
  requireRole("CUSTOMER"),
  uploadSingle("voice", "VOICE"),
  ordersController.createVoice,
);

ordersRouter.post(
  "/photo",
  requireAuth,
  requireRole("CUSTOMER"),
  uploadSingle("photo", "PHOTO"),
  ordersController.createPhoto,
);

ordersRouter.get(
  "/",
  requireAuth,
  validate({ query: listOrdersQuerySchema }),
  ordersController.list,
);

ordersRouter.get(
  "/:id",
  requireAuth,
  validate({ params: orderIdParamSchema }),
  ordersController.getById,
);

ordersRouter.patch(
  "/:id/status",
  requireAuth,
  requireRole("ADMIN"),
  validate({ params: orderIdParamSchema, body: updateStatusSchema }),
  audit("UPDATE", "Order"),
  ordersController.updateStatus,
);

ordersRouter.get(
  "/:id/tracking",
  requireAuth,
  validate({ params: orderIdParamSchema }),
  ordersController.getTracking,
);

ordersRouter.get(
  "/:id/attachment",
  requireAuth,
  requireRole("ADMIN"),
  validate({ params: orderIdParamSchema }),
  ordersController.getAttachment,
);

export default ordersRouter;
