/**
 * Socket.IO room-name helpers.
 *
 * Two room families are used:
 *  - `admin_room`        — every connected admin joins this shared room.
 *  - `customer_{userId}` — each customer joins a private room keyed by user id.
 *
 * Centralizing the naming here keeps the connection handler and the emit
 * helpers in agreement (Requirements 6.1-6.4).
 */

/** The shared room all admins join. */
export function adminRoom(): string {
  return "admin_room";
}

/** The private per-customer room for the given user id. */
export function customerRoom(userId: string): string {
  return `customer_${userId}`;
}
