/**
 * Dashboard React Query hook (admin).
 *
 * `useDashboardMetrics` reads the aggregated headline figures
 * (`GET /api/dashboard/metrics`). Realtime `newOrder` socket events invalidate
 * the `["dashboard"]` key so the metrics stay fresh (see `socket.ts`).
 */

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { DashboardMetrics } from "@/types";

/** Fetches the admin dashboard metrics. */
export function useDashboardMetrics(enabled = true) {
  return useQuery({
    queryKey: ["dashboard", "metrics"],
    queryFn: () => api.get<DashboardMetrics>("/api/dashboard/metrics"),
    enabled,
  });
}
