import { z } from "zod";

/**
 * Zod request schemas for the orders module.
 *
 * Cart orders carry one or more line items (vegetable + positive quantity in
 * kg). Text orders carry free-form content. Voice/photo orders carry only a
 * multipart file (validated by the upload middleware) and have no JSON body.
 * Status updates carry the target status plus an optional note.
 */

const quantityKg = z.coerce
  .number({ invalid_type_error: "quantityKg must be a number" })
  .positive("quantityKg must be greater than 0");

const orderStatus = z.enum(
  [
    "SUBMITTED",
    "VIEWED",
    "VOICE_REVIEWED",
    "PHOTO_REVIEWED",
    "APPROVED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
  ],
  { invalid_type_error: "Invalid order status" },
);

export const cartOrderSchema = z.object({
  items: z
    .array(
      z.object({
        vegetableId: z.string().min(1, "vegetableId is required"),
        quantityKg,
      }),
    )
    .min(1, "At least one item is required"),
});

export const textOrderSchema = z.object({
  textContent: z.string().trim().min(1, "textContent is required").max(2000),
});

export const updateStatusSchema = z.object({
  status: orderStatus,
  note: z.string().trim().min(1).max(500).optional(),
});

export const listOrdersQuerySchema = z.object({
  status: orderStatus.optional(),
  customerId: z.string().min(1).optional(),
});

export const orderIdParamSchema = z.object({
  id: z.string().min(1, "Order id is required"),
});

export type CartOrderInput = z.infer<typeof cartOrderSchema>;
export type TextOrderInput = z.infer<typeof textOrderSchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;
