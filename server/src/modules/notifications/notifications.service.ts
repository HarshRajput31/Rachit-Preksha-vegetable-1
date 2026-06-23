import type { Notification } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { notFound } from "../../utils/errors.js";
import { emitToCustomer } from "../../sockets/io.js";
import { SOCKET_EVENTS } from "../../sockets/events.js";

/**
 * Notifications service.
 *
 * Persists per-user notifications and emits a realtime `newNotification` event
 * to the recipient's room on creation (Requirement 6.4). Other modules (e.g.
 * the orders service) call `createNotification` to notify a customer about
 * lifecycle activity; this keeps the socket emit and persistence in one place.
 */

export interface NotificationDTO {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: Date;
}

export interface CreateNotificationInput {
  userId: string;
  type: string;
  title: string;
  body: string;
}

function toNotificationDTO(n: Notification): NotificationDTO {
  return {
    id: n.id,
    userId: n.userId,
    type: n.type,
    title: n.title,
    body: n.body,
    read: n.read,
    createdAt: n.createdAt,
  };
}

/**
 * Persists a notification for a user and emits `newNotification` to that
 * user's room so connected clients update without polling.
 */
export async function createNotification(
  input: CreateNotificationInput,
): Promise<NotificationDTO> {
  const notification = await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body,
    },
  });

  const dto = toNotificationDTO(notification);
  emitToCustomer(input.userId, SOCKET_EVENTS.NEW_NOTIFICATION, dto);
  return dto;
}

/** Lists a user's notifications, newest first. */
export async function listForUser(userId: string): Promise<NotificationDTO[]> {
  const notifications = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return notifications.map(toNotificationDTO);
}

/**
 * Marks a single notification as read. Scoped to the owning user so one user
 * cannot mutate another's notifications (404 when absent or not owned).
 */
export async function markRead(id: string, userId: string): Promise<NotificationDTO> {
  const existing = await prisma.notification.findFirst({ where: { id, userId } });
  if (!existing) throw notFound("Notification not found");

  const updated = await prisma.notification.update({
    where: { id },
    data: { read: true },
  });
  return toNotificationDTO(updated);
}

/** Marks all of a user's notifications as read. Returns the affected count. */
export async function markAllRead(userId: string): Promise<{ ok: true; count: number }> {
  const result = await prisma.notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  });
  return { ok: true, count: result.count };
}
