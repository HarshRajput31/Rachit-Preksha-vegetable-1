import type { Role } from "@prisma/client";

/**
 * Express request augmentation.
 *
 * `requireAuth` populates `req.user` after verifying the Bearer access token.
 * Downstream middleware (RBAC) and controllers read the authenticated user's
 * id and role from here.
 */
declare global {
  namespace Express {
    interface AuthenticatedUser {
      id: string;
      role: Role;
    }

    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export {};
