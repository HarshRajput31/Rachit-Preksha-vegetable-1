/**
 * Socket.IO client for FreshVeg Connect realtime updates.
 *
 * Connects to `VITE_API_BASE_URL` with a JWT handshake (`auth: { token }`),
 * matching the backend handshake middleware in `server/src/sockets/io.ts`.
 * Once connected, the backend joins the socket to `admin_room` (admins) and
 * `customer_{userId}` (all users) and emits lifecycle + notification events.
 *
 * `subscribeRealtime` wires those events to React Query cache invalidation so
 * the UI refreshes without polling: order lifecycle events invalidate order
 * and dashboard queries, `newNotification` invalidates the notifications query.
 */

import { io, type Socket } from "socket.io-client";
import type { QueryClient } from "@tanstack/react-query";
import { getApiBaseUrl, getAccessToken } from "@/lib/api-client";

/** Server → client event names (mirror `server/src/sockets/events.ts`). */
export const SOCKET_EVENTS = {
  NEW_ORDER: "newOrder",
  ORDER_VIEWED: "orderViewed",
  VOICE_REVIEWED: "voiceReviewed",
  PHOTO_REVIEWED: "photoReviewed",
  ORDER_APPROVED: "orderApproved",
  ORDER_PREPARING: "orderPreparing",
  OUT_FOR_DELIVERY: "outForDelivery",
  ORDER_DELIVERED: "orderDelivered",
  NEW_NOTIFICATION: "newNotification",
} as const;

/** Lifecycle events emitted to a customer when their order status changes. */
const ORDER_LIFECYCLE_EVENTS: string[] = [
  SOCKET_EVENTS.ORDER_VIEWED,
  SOCKET_EVENTS.VOICE_REVIEWED,
  SOCKET_EVENTS.PHOTO_REVIEWED,
  SOCKET_EVENTS.ORDER_APPROVED,
  SOCKET_EVENTS.ORDER_PREPARING,
  SOCKET_EVENTS.OUT_FOR_DELIVERY,
  SOCKET_EVENTS.ORDER_DELIVERED,
];

let socket: Socket | null = null;

/**
 * Connects (or reconnects) the shared socket using the current access token.
 * Safe to call multiple times; an existing connection is torn down first so
 * the handshake always carries a fresh token. Returns null when no base URL or
 * access token is available (e.g. before login).
 */
export function connectSocket(token: string | null = getAccessToken()): Socket | null {
  const base = getApiBaseUrl();
  if (!base || !token) return null;

  if (socket) {
    socket.disconnect();
    socket = null;
  }

  socket = io(base, {
    auth: { token },
    transports: ["websocket"],
    autoConnect: true,
  });

  return socket;
}

/** Returns the current socket instance, if connected. */
export function getSocket(): Socket | null {
  return socket;
}

/** Disconnects and clears the shared socket (used on logout). */
export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

/**
 * Subscribes the given socket to lifecycle + notification events and wires
 * them to React Query cache invalidation. Returns an unsubscribe function that
 * removes the listeners (call it on cleanup).
 */
export function subscribeRealtime(socketInstance: Socket, queryClient: QueryClient): () => void {
  const invalidateOrders = () => {
    void queryClient.invalidateQueries({ queryKey: ["orders"] });
    void queryClient.invalidateQueries({ queryKey: ["order"] });
    void queryClient.invalidateQueries({ queryKey: ["order-tracking"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const invalidateNotifications = () => {
    void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  };

  // Admins: a brand-new order arrived.
  socketInstance.on(SOCKET_EVENTS.NEW_ORDER, invalidateOrders);

  // Customers: their order advanced through the lifecycle.
  for (const event of ORDER_LIFECYCLE_EVENTS) {
    socketInstance.on(event, invalidateOrders);
  }

  // Anyone: a notification was created for them.
  socketInstance.on(SOCKET_EVENTS.NEW_NOTIFICATION, invalidateNotifications);

  return () => {
    socketInstance.off(SOCKET_EVENTS.NEW_ORDER, invalidateOrders);
    for (const event of ORDER_LIFECYCLE_EVENTS) {
      socketInstance.off(event, invalidateOrders);
    }
    socketInstance.off(SOCKET_EVENTS.NEW_NOTIFICATION, invalidateNotifications);
  };
}

/**
 * Convenience helper: connect with the current token and subscribe to realtime
 * cache invalidation in one call. Returns a cleanup function that unsubscribes
 * and disconnects. Returns a no-op cleanup when no connection could be made.
 */
export function startRealtime(queryClient: QueryClient): () => void {
  const instance = connectSocket();
  if (!instance) return () => {};
  const unsubscribe = subscribeRealtime(instance, queryClient);
  return () => {
    unsubscribe();
    disconnectSocket();
  };
}
