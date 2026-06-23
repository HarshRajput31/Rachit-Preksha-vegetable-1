import { z } from "zod";

/**
 * Zod request schemas for the vegetable catalog module.
 *
 * Create/update bodies arrive as multipart form fields (alongside an optional
 * image file), so numeric fields are coerced from strings. The catalog query
 * coerces pagination params and applies sensible defaults.
 */

const category = z.enum(["LEAFY", "ROOT", "FRUITS", "HERBS"], {
  invalid_type_error: "Invalid category",
});

const freshness = z.enum(["PREMIUM", "FRESH", "DAILY"], {
  invalid_type_error: "Invalid freshness",
});

const status = z.enum(["Out", "Low Stock", "Active"], {
  invalid_type_error: "Invalid status",
});

const nonNegative = z.coerce.number().nonnegative();

export const createVegetableSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  emoji: z.string().trim().min(1).max(16).optional(),
  pricePerKg: nonNegative,
  stockKg: nonNegative.optional(),
  category,
  freshness: freshness.optional(),
  lowStockThreshold: nonNegative.optional(),
});

export const updateVegetableSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    emoji: z.string().trim().min(1).max(16),
    pricePerKg: nonNegative,
    stockKg: nonNegative,
    category,
    freshness,
    lowStockThreshold: nonNegative,
  })
  .partial();

export const catalogQuerySchema = z.object({
  search: z.string().trim().min(1).optional(),
  category: category.optional(),
  status: status.optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export const vegetableIdParamSchema = z.object({
  id: z.string().min(1, "Vegetable id is required"),
});

export type CreateVegetableInput = z.infer<typeof createVegetableSchema>;
export type UpdateVegetableInput = z.infer<typeof updateVegetableSchema>;
export type CatalogQuery = z.infer<typeof catalogQuerySchema>;
