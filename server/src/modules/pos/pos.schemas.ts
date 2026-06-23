import { z } from "zod";

/**
 * Zod request schemas for the POS module.
 *
 * A sale carries one or more line items (vegetable + positive quantity in kg).
 * The sales list accepts an optional inclusive date range (`from` / `to`,
 * coerced to dates). The id param identifies a single sale for detail and
 * invoice endpoints.
 */

const quantityKg = z.coerce
  .number({ invalid_type_error: "quantityKg must be a number" })
  .positive("quantityKg must be greater than 0");

export const createSaleSchema = z.object({
  items: z
    .array(
      z.object({
        vegetableId: z.string().min(1, "vegetableId is required"),
        quantityKg,
      }),
    )
    .min(1, "At least one item is required"),
});

export const listSalesQuerySchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const saleIdParamSchema = z.object({
  id: z.string().min(1, "Sale id is required"),
});

export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type ListSalesQuery = z.infer<typeof listSalesQuerySchema>;
