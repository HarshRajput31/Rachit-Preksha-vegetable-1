import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { uploadOptionalSingle } from "../../middleware/upload.js";
import * as vegetablesController from "./vegetables.controller.js";
import {
  catalogQuerySchema,
  createVegetableSchema,
  updateVegetableSchema,
  vegetableIdParamSchema,
} from "./vegetables.schemas.js";

/**
 * Vegetables router, mounted under `/api/vegetables` in `app.ts`.
 *
 *  - `GET /`, `GET /:id` — public catalog read.
 *  - `POST /`, `PATCH /:id`, `DELETE /:id` — admin mutations (audited), using
 *    the upload middleware for an optional `image` field. multer runs before
 *    validation so multipart form fields are populated on `req.body`.
 */
export const vegetablesRouter: Router = Router();

vegetablesRouter.get("/", validate({ query: catalogQuerySchema }), vegetablesController.list);

vegetablesRouter.get(
  "/:id",
  validate({ params: vegetableIdParamSchema }),
  vegetablesController.getById,
);

vegetablesRouter.post(
  "/",
  requireAuth,
  requireRole("ADMIN"),
  uploadOptionalSingle("image", "IMAGE"),
  validate({ body: createVegetableSchema }),
  vegetablesController.create,
);

vegetablesRouter.patch(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  uploadOptionalSingle("image", "IMAGE"),
  validate({ params: vegetableIdParamSchema, body: updateVegetableSchema }),
  vegetablesController.update,
);

vegetablesRouter.delete(
  "/:id",
  requireAuth,
  requireRole("ADMIN"),
  validate({ params: vegetableIdParamSchema }),
  vegetablesController.remove,
);

export default vegetablesRouter;
