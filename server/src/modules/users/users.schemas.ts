import { z } from "zod";

/**
 * Zod request schemas for the users / profile module.
 *
 * - `updateProfileSchema` validates a `PATCH /me` body. The phone number is
 *   required (Requirement 2.2); a missing/blank phone yields a 400 via the
 *   `validate` middleware before the service runs.
 * - `assignRoleSchema` validates the admin role-assignment body.
 * - `userIdParamSchema` validates the `:id` route parameter.
 * - `listUsersQuerySchema` validates the admin list filters.
 */

const phone = z
  .string({ required_error: "Phone number is required" })
  .trim()
  .min(7, "A valid phone number is required")
  .max(20, "A valid phone number is required");

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(120).optional(),
  address: z.string().trim().max(500).optional(),
  phone,
  altPhone: z.string().trim().max(20).optional(),
});

export const assignRoleSchema = z.object({
  role: z.enum(["ADMIN", "CUSTOMER"], {
    required_error: "Role is required",
    invalid_type_error: "Role must be ADMIN or CUSTOMER",
  }),
});

export const userIdParamSchema = z.object({
  id: z.string().min(1, "User id is required"),
});

export const listUsersQuerySchema = z.object({
  role: z.enum(["ADMIN", "CUSTOMER"]).optional(),
  search: z.string().trim().min(1).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type AssignRoleInput = z.infer<typeof assignRoleSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
