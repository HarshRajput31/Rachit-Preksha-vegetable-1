import { prisma } from "../../config/prisma.js";

/**
 * Dashboard metrics service.
 *
 * Aggregates the headline figures for the admin dashboard (Requirement 7.1):
 * order counts by lifecycle stage, customer and vegetable counts, and total
 * revenue. Counts use `prisma.count`; revenue uses `prisma.aggregate`.
 *
 *  - `pendingOrders`   — orders that have not yet reached APPROVED (the stages
 *    before approval: SUBMITTED, VIEWED, VOICE_REVIEWED, PHOTO_REVIEWED).
 *  - `approvedOrders`  — orders currently in APPROVED.
 *  - `deliveredOrders` — orders in DELIVERED.
 *  - `totalRevenue`    — sum of `Order.total` for DELIVERED orders, in INR.
 */

export interface DashboardMetrics {
  totalOrders: number;
  pendingOrders: number;
  approvedOrders: number;
  deliveredOrders: number;
  customerCount: number;
  vegetableCount: number;
  totalRevenue: number;
}

const PENDING_STATUSES = [
  "SUBMITTED",
  "VIEWED",
  "VOICE_REVIEWED",
  "PHOTO_REVIEWED",
] as const;

export async function getMetrics(): Promise<DashboardMetrics> {
  const [
    totalOrders,
    pendingOrders,
    approvedOrders,
    deliveredOrders,
    customerCount,
    vegetableCount,
    revenueAgg,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { status: { in: [...PENDING_STATUSES] } } }),
    prisma.order.count({ where: { status: "APPROVED" } }),
    prisma.order.count({ where: { status: "DELIVERED" } }),
    prisma.user.count({ where: { role: "CUSTOMER" } }),
    prisma.vegetable.count(),
    prisma.order.aggregate({
      where: { status: "DELIVERED" },
      _sum: { total: true },
    }),
  ]);

  return {
    totalOrders,
    pendingOrders,
    approvedOrders,
    deliveredOrders,
    customerCount,
    vegetableCount,
    totalRevenue: revenueAgg._sum.total?.toNumber() ?? 0,
  };
}
