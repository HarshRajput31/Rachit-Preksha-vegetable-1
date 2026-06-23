/**
 * Vegetable stock status derivation.
 *
 * The status is never persisted; it is derived in DTOs from the current stock
 * level and the configured low-stock threshold (Requirement 7.6):
 *
 *   stockKg <= 0                   -> "Out"
 *   stockKg <= lowStockThreshold   -> "Low Stock"
 *   otherwise                      -> "Active"
 *
 * This is a pure function operating on plain numbers; callers convert Prisma
 * `Decimal` values to numbers before invoking it.
 */
export type StockStatus = "Out" | "Low Stock" | "Active";

export function deriveStatus(stockKg: number, lowStockThreshold: number): StockStatus {
  if (stockKg <= 0) return "Out";
  if (stockKg <= lowStockThreshold) return "Low Stock";
  return "Active";
}
