import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as usersController from "./users.controller.js";
import {
  assignRoleSchema,
  listUsersQuerySchema,
  updateProfileSchema,
  userIdParamSchema,
} from "./users.schemas.js";

/**
 * Users router, mounted under `/api/users` in `app.ts`.
 *
 *  - `GET /me`, `PATCH /me` — any authenticated user manages their own profile.
 *  - `GET /` — admin lists users (role/search filters).
 *  - `PATCH /:id/role` — admin assigns/removes the Admin role (audited).
 */
export const usersRouter: Router = Router();

usersRouter.get("/me", requireAuth, usersController.getMe);

usersRouter.patch(
  "/me",
  requireAuth,
  validate({ body: updateProfileSchema }),
  usersController.updateMe,
);

usersRouter.get(
  "/",
  requireAuth,
  requireRole("ADMIN"),
  validate({ query: listUsersQuerySchema }),
  usersController.listUsers,
);

usersRouter.patch(
  "/:id/role",
  requireAuth,
  requireRole("ADMIN"),
  validate({ params: userIdParamSchema, body: assignRoleSchema }),
  usersController.setRole,
);

export default usersRouter;
