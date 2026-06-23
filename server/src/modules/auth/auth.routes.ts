import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import * as authController from "./auth.controller.js";
import {
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
} from "./auth.schemas.js";

/**
 * Auth router, mounted under `/api/auth` in `app.ts`.
 *
 * Public endpoints validate their bodies via Zod before reaching the
 * controller. `/logout` requires a valid access token so the correct user's
 * refresh hash is cleared. Rate limiting on these routes is applied centrally
 * in Task 14.
 */
export const authRouter: Router = Router();

authRouter.post("/register", validate({ body: registerSchema }), authController.register);

authRouter.post("/login", validate({ body: loginSchema }), authController.login);

authRouter.post("/refresh", validate({ body: refreshSchema }), authController.refresh);

authRouter.post("/logout", requireAuth, authController.logout);

authRouter.post(
  "/forgot-password",
  validate({ body: forgotPasswordSchema }),
  authController.forgotPassword,
);

authRouter.post(
  "/reset-password",
  validate({ body: resetPasswordSchema }),
  authController.resetPassword,
);

export default authRouter;
