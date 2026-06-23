import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { verifyAccessToken } from "../services/token-service.js";
import { adminRoom, customerRoom } from "./rooms.js";

/**
 * Socket.IO realtime layer.
 *
 * The Socket.IO server shares the application's single Node `http.Server`
 * instance so REST and WebSocket traffic run on one port and one CORS policy.
 *
 * Authentication: a JWT access token must be supplied in `handshake.auth.token`
 * and is verified during the handshake. On connect, admins join `admin_room`
 * and every user joins their private `customer_{userId}` room (Requirement 6.1).
 *
 * Services emit through `emitToCustomer` / `emitToAdmins` rather than importing
 * Socket.IO directly. This module never imports the service layer, so there is
 * no circular dependency (services -> sockets/io, never the reverse).
 */

let io: Server | null = null;

/**
 * Creates and configures the Socket.IO server on the shared HTTP server.
 * Safe to call once during bootstrap; returns the created server.
 */
export function initSocket(server: HttpServer): Server {
  io = new Server(server, {
    cors: {
      origin: env.FRONTEND_ORIGIN,
      credentials: true,
    },
  });

  // JWT handshake authentication. Reject connections without a valid token.
  io.use((socket: Socket, next) => {
    try {
      const token = socket.handshake.auth?.token as string | undefined;
      const payload = verifyAccessToken(token);
      socket.data.userId = payload.sub;
      socket.data.role = payload.role;
      next();
    } catch {
      next(new Error("UNAUTHORIZED"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const userId = socket.data.userId as string;
    const role = socket.data.role as string;

    if (role === "ADMIN") socket.join(adminRoom());
    socket.join(customerRoom(userId));

    logger.debug("Socket connected", { userId, role, socketId: socket.id });

    socket.on("disconnect", (reason) => {
      logger.debug("Socket disconnected", { userId, socketId: socket.id, reason });
    });
  });

  logger.info("Socket.IO server initialized");
  return io;
}

/** Returns the initialized Socket.IO server, or null if not yet initialized. */
export function getIO(): Server | null {
  return io;
}

/** Emits an event with payload to a single customer's private room. */
export function emitToCustomer(customerId: string, event: string, payload: unknown): void {
  if (!io) return;
  io.to(customerRoom(customerId)).emit(event, payload);
}

/** Emits an event with payload to all connected admins. */
export function emitToAdmins(event: string, payload: unknown): void {
  if (!io) return;
  io.to(adminRoom()).emit(event, payload);
}
