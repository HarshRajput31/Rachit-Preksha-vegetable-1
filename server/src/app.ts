import express, { type Express, type Request, type Response } from "express";
import helmet from "helmet";
import cors from "cors";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { authRateLimiter } from "./middleware/rate-limit.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";
import { uploadsRouter } from "./modules/uploads/uploads.routes.js";
import { vegetablesRouter } from "./modules/vegetables/vegetables.routes.js";
import { cartRouter } from "./modules/cart/cart.routes.js";
import { ordersRouter } from "./modules/orders/orders.routes.js";
import { inventoryRouter } from "./modules/inventory/inventory.routes.js";
import { posRouter } from "./modules/pos/pos.routes.js";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
import { notificationsRouter } from "./modules/notifications/notifications.routes.js";

/**
 * Assembles the Express application.
 *
 * Security middleware (Helmet headers, CORS restricted to the configured
 * frontend origin) runs first, followed by body parsing. Authentication
 * endpoints are rate limited. Every feature router is mounted under `/api`,
 * and the 404 + central error handlers are registered last so they catch
 * errors from all preceding handlers.
 */
export function createApp(): Express {
  const app = express();

  // Trust the platform proxy (Railway) so client IPs and protocol are correct.
  app.set("trust proxy", 1);

  // --- Security middleware ------------------------------------------------
  app.use(helmet());
  app.use(cors({ origin: env.FRONTEND_ORIGIN, credentials: true }));

  // Body parsing. (FormData/multipart is handled per-route by multer.)
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true }));

  // --- Health check -------------------------------------------------------
  app.get("/health", (_req: Request, res: Response) => {
    res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // --- Feature routers ----------------------------------------------------
  // Rate limiting is applied to authentication endpoints only.
  app.use("/api/auth", authRateLimiter, authRouter);
  app.use("/api/users", usersRouter);
  app.use("/api/uploads", uploadsRouter);
  app.use("/api/vegetables", vegetablesRouter);
  app.use("/api/cart", cartRouter);
  app.use("/api/orders", ordersRouter);
  app.use("/api/inventory", inventoryRouter);
  app.use("/api/pos", posRouter);
  app.use("/api/dashboard", dashboardRouter);
  app.use("/api/notifications", notificationsRouter);

  // --- 404 + error handling (must remain last) ----------------------------
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
