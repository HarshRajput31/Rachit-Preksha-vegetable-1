import { PrismaClient } from "@prisma/client";
import { isProduction } from "./env.js";

/**
 * Prisma client singleton.
 *
 * A single shared `PrismaClient` instance is reused across every module to
 * avoid exhausting the database connection pool. During development, hot
 * reloading (tsx watch) can re-evaluate modules repeatedly, so the instance is
 * cached on `globalThis` to prevent creating a new client on each reload.
 */

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: isProduction ? ["error"] : ["query", "warn", "error"],
  });

if (!isProduction) {
  globalForPrisma.prisma = prisma;
}
