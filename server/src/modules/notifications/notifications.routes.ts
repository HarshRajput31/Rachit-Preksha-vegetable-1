import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { requireAuth } from "../../middleware/require-auth.js";
import * as notificationsController from "./notifications.controller.js";
import { notificationIdParamSchema } from "./notifications.schemas.js";

/**
 * Notifications router, mounted under `/api/notifications` in `app.ts`.
 *
 *  - `GET /`            — list the authenticated user's notifications.
 *  - `PATCH /:id/read`  — mark a single notification read.
 *  - `PATCH /read-all`  — mark all of the user's notifications read.
 *
 * `/read-all` is registered before `/:id/read` so it is not shadowed by the
 * parameterized route.
 */
export const notificationsRouter: Router = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get("/", notificationsController.list);

notificationsRouter.patch("/read-all", notificationsController.markAllRead);

notificationsRouter.patch(
  "/:id/read",
  validate({ params: notificationIdParamSchema }),
  notificationsController.markRead,
);

export default notificationsRouter;
