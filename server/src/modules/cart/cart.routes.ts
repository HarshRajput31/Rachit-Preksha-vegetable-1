import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as cartController from "./cart.controller.js";
import {
  addCartItemSchema,
  cartItemParamSchema,
  updateCartItemSchema,
} from "./cart.schemas.js";

/**
 * Cart router, mounted under `/api/cart` in `app.ts`.
 *
 * All routes require an authenticated customer and operate on that customer's
 * own persisted cart (Requirement 3.4).
 */
export const cartRouter: Router = Router();

cartRouter.use(requireAuth, requireRole("CUSTOMER"));

cartRouter.get("/", cartController.getCart);

cartRouter.post("/items", validate({ body: addCartItemSchema }), cartController.addItem);

cartRouter.patch(
  "/items/:vegetableId",
  validate({ params: cartItemParamSchema, body: updateCartItemSchema }),
  cartController.updateItem,
);

cartRouter.delete(
  "/items/:vegetableId",
  validate({ params: cartItemParamSchema }),
  cartController.removeItem,
);

export default cartRouter;
