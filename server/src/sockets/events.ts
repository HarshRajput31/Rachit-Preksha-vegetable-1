import type { OrderStatus } from "@prisma/client";

/**
 * Socket.IO event-name constants and the order-lifecycle -> event map.
 *
 * Event names are kept as string constants so the realtime layer, the orders
 * service, and the notifications service all reference one canonical spelling
 * (Requirements 6.2-6.4). The lifecycle map mirrors `STATUS_EVENT_MAP` in
 * `utils/order-status.ts`; both intentionally use identical event names.
 */

export const SOCKET_EVENTS = {
  /** Emitted to `admin_room` when a customer creates an order. */
  NEW_ORDER: "newOrder",
  /** Emitted to a user's room when a notification is created. */
  NEW_NOTIFICATION: "newNotification",
  /** Per-status lifecycle events emitted to the owning customer. */
  ORDER_VIEWED: "orderViewed",
  VOICE_REVIEWED: "voiceReviewed",
  PHOTO_REVIEWED: "photoReviewed",
  ORDER_APPROVED: "orderApproved",
  ORDER_PREPARING: "orderPreparing",
  OUT_FOR_DELIVERY: "outForDelivery",
  ORDER_DELIVERED: "orderDelivered",
} as const;

export type SocketEvent = (typeof SOCKET_EVENTS)[keyof typeof SOCKET_EVENTS];

/**
 * Maps an order status to the lifecycle event emitted to the owning customer
 * when the order enters that status. `SUBMITTED` maps to `null` because order
 * creation is announced to admins via `newOrder` rather than to the customer.
 */
export const LIFECYCLE_EVENT_MAP: Record<OrderStatus, SocketEvent | null> = {
  SUBMITTED: null,
  VIEWED: SOCKET_EVENTS.ORDER_VIEWED,
  VOICE_REVIEWED: SOCKET_EVENTS.VOICE_REVIEWED,
  PHOTO_REVIEWED: SOCKET_EVENTS.PHOTO_REVIEWED,
  APPROVED: SOCKET_EVENTS.ORDER_APPROVED,
  PREPARING: SOCKET_EVENTS.ORDER_PREPARING,
  OUT_FOR_DELIVERY: SOCKET_EVENTS.OUT_FOR_DELIVERY,
  DELIVERED: SOCKET_EVENTS.ORDER_DELIVERED,
};
