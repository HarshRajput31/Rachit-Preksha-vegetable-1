/**
 * Inventory React Query hooks (admin).
 *
 * `useInventory` lists every vegetable with its derived stock status;
 * `useInventoryAlerts` returns the low-stock / out-of-stock partition.
 */

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { InventoryAlerts, Vegetable } from "@/types";

const INVENTORY_KEY = "inventory";

/** Lists all vegetables with derived stock status (admin). */
export function useInventory(enabled = true) {
  return useQuery({
    queryKey: [INVENTORY_KEY, "list"],
    queryFn: () => api.get<{ items: Vegetable[] }>("/api/inventory").then((r) => r.items),
    enabled,
  });
}

/** Returns low-stock and out-of-stock vegetables (admin). */
export function useInventoryAlerts(enabled = true) {
  return useQuery({
    queryKey: [INVENTORY_KEY, "alerts"],
    queryFn: () => api.get<InventoryAlerts>("/api/inventory/alerts"),
    enabled,
  });
}
