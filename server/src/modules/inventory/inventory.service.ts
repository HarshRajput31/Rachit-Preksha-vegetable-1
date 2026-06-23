import { prisma } from "../../config/prisma.js";
import { toVegetableDTO, type VegetableDTO } from "../vegetables/vegetables.service.js";

/**
 * Inventory service.
 *
 * Surfaces the full vegetable catalog with derived stock status and an alerts
 * view partitioning vegetables into low-stock and out-of-stock buckets. The
 * status is never persisted; it is derived per row via `derive-status` inside
 * the shared `toVegetableDTO` mapper (Requirement 7.6).
 */

export interface InventoryAlerts {
  lowStock: VegetableDTO[];
  outOfStock: VegetableDTO[];
}

/** Lists every vegetable with its derived stock `status`, ordered by name. */
export async function list(): Promise<VegetableDTO[]> {
  const rows = await prisma.vegetable.findMany({ orderBy: { name: "asc" } });
  return rows.map(toVegetableDTO);
}

/**
 * Partitions the catalog into low-stock and out-of-stock alerts based on the
 * derived status: `"Out"` rows are out-of-stock, `"Low Stock"` rows are
 * low-stock. `"Active"` rows raise no alert.
 */
export async function alerts(): Promise<InventoryAlerts> {
  const items = await list();
  const lowStock: VegetableDTO[] = [];
  const outOfStock: VegetableDTO[] = [];

  for (const item of items) {
    if (item.status === "Out") outOfStock.push(item);
    else if (item.status === "Low Stock") lowStock.push(item);
  }

  return { lowStock, outOfStock };
}
