import http from "node:http";
import { app } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { prisma } from "./config/prisma.js";
import { initSocket } from "./sockets/io.js";

/**
 * HTTP server bootstrap.
 *
 * Express and Socket.IO share a single Node `http.Server` instance so REST and
 * WebSocket traffic run on one port and one CORS policy. `initSocket` attaches
 * the Socket.IO server (with JWT handshake auth and room assignment) to the
 * same server before it begins listening.
 */
const server = http.createServer(app);

// Attach the Socket.IO realtime layer to the shared HTTP server.
initSocket(server);

server.listen(env.PORT, () => {
  logger.info(`FreshVeg Connect Backend listening on port ${env.PORT}`, {
    env: env.NODE_ENV,
  });
});

server.on("error", (err) => {
  logger.error("HTTP server error", err);
  process.exit(1);
});

/** Graceful shutdown: stop accepting connections and disconnect Prisma. */
async function shutdown(signal: string): Promise<void> {
  logger.info(`Received ${signal}, shutting down gracefully`);
  server.close(() => {
    logger.info("HTTP server closed");
  });
  try {
    await prisma.$disconnect();
  } catch (err) {
    logger.error("Error during Prisma disconnect", err);
  } finally {
    process.exit(0);
  }
}

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

export { server };
