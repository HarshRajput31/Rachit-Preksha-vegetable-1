import { z } from "zod";

/**
 * Zod request schemas for the cart module.
 *
 * Quantities are in kilograms and must be strictly positive. Bodies are JSON
 * (not multipart) so coercion is light.
 */

const quantityKg = z.coerce
  .number({ invalid_type_error: "quantityKg must be a number" })
  .positive("quantityKg must be greater than 0");

export const addCartItemSchema = z.object({
  vegetableId: z.string().min(1, "vegetableId is required"),
  quantityKg,
});

export const updateCartItemSchema = z.object({
  quantityKg,
});

export const cartItemParamSchema = z.object({
  vegetableId: z.string().min(1, "vegetableId is required"),
});

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
