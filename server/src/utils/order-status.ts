import type { OrderStatus } from "@prisma/client";

/**
 * Order lifecycle transition rules and the lifecycle -> Socket.IO event map.
 *
 * The order lifecycle is a strict directed graph:
 *
 *   SUBMITTED -> VIEWED -> { VOICE_REVIEWED | PHOTO_REVIEWED | APPROVED }
 *             -> APPROVED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED
 *
 * `canTransition` is the single source of truth used by the orders service to
 * reject invalid status changes with HTTP 409 (Requirement 5.2).
 */

/** Allowed forward transitions for each order status. */
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  SUBMITTED: ["VIEWED"],
  VIEWED: ["VOICE_REVIEWED", "PHOTO_REVIEWED", "APPROVED"],
  VOICE_REVIEWED: ["APPROVED"],
  PHOTO_REVIEWED: ["APPROVED"],
  APPROVED: ["PREPARING"],
  PREPARING: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
};

/**
 * Maps each order status to the Socket.IO event emitted to the owning customer
 * when the order transitions into that status. `SUBMITTED` has no mapped event
 * because order creation is signalled to admins via `newOrder` separately.
 */
export const STATUS_EVENT_MAP: Record<OrderStatus, string | null> = {
  SUBMITTED: null,
  VIEWED: "orderViewed",
  VOICE_REVIEWED: "voiceReviewed",
  PHOTO_REVIEWED: "photoReviewed",
  APPROVED: "orderApproved",
  PREPARING: "orderPreparing",
  OUT_FOR_DELIVERY: "outForDelivery",
  DELIVERED: "orderDelivered",
};

/** Returns true when an order may legally transition from `from` to `to`. */
export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
