import { z } from "zod";

/**
 * Zod request schemas for the notifications module.
 *
 * Only the `:id` path param needs validation; list and mark-all-read take no
 * input beyond the authenticated user.
 */
export const notificationIdParamSchema = z.object({
  id: z.string().min(1, "Notification id is required"),
});
