import { z } from "zod";

/**
 * Zod request schemas for the auth module.
 *
 * Each exported schema validates the JSON body of its endpoint. Inferred types
 * are re-exported for use in the service/controller layers.
 */

const email = z
  .string({ required_error: "Email is required" })
  .trim()
  .toLowerCase()
  .email("A valid email is required");

const password = z
  .string({ required_error: "Password is required" })
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters");

const phone = z
  .string({ required_error: "Phone number is required" })
  .trim()
  .min(7, "A valid phone number is required")
  .max(20, "A valid phone number is required");

export const registerSchema = z.object({
  email,
  password,
  fullName: z
    .string({ required_error: "Full name is required" })
    .trim()
    .min(1, "Full name is required")
    .max(120, "Full name is too long"),
  phone,
  altPhone: z.string().trim().max(20).optional(),
});

export const loginSchema = z.object({
  email,
  password: z.string({ required_error: "Password is required" }).min(1, "Password is required"),
});

export const refreshSchema = z.object({
  refreshToken: z
    .string({ required_error: "Refresh token is required" })
    .min(1, "Refresh token is required"),
});

export const forgotPasswordSchema = z.object({
  email,
});

export const resetPasswordSchema = z.object({
  token: z
    .string({ required_error: "Reset token is required" })
    .min(1, "Reset token is required"),
  newPassword: password,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
