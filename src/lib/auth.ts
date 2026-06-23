/**
 * Lightweight client-side auth helpers.
 *
 * The backend issues a JWT access token whose payload is `{ sub, role }`.
 * These helpers decode that token (without verifying the signature — the
 * server is always the source of truth) so the UI can make presentation-only
 * decisions such as redirecting an admin to the admin dashboard or gating an
 * authenticated query.
 */

import { getAccessToken } from "@/lib/api-client";
import type { Role } from "@/types";

interface JwtPayload {
  sub: string;
  role: Role;
  exp?: number;
}

/** Window event dispatched by the API client whenever the token set changes. */
export const AUTH_CHANGE_EVENT = "freshveg-auth-change";

/** Decodes a JWT payload segment, returning null on any malformed input. */
export function decodeToken(token: string | null): JwtPayload | null {
  if (!token) return null;
  try {
    const segment = token.split(".")[1];
    if (!segment) return null;
    const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
    const json =
      typeof atob === "function"
        ? atob(normalized)
        : Buffer.from(normalized, "base64").toString("utf-8");
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

/** Returns the decoded payload of the current access token (or null). */
export function getCurrentUser(): JwtPayload | null {
  return decodeToken(getAccessToken());
}

/** True when an access token is present. */
export function isAuthenticated(): boolean {
  return Boolean(getAccessToken());
}

/** Returns the current user's role, or null when unauthenticated. */
export function getCurrentRole(): Role | null {
  return getCurrentUser()?.role ?? null;
}

/** True when the current user is an admin. */
export function isAdmin(): boolean {
  return getCurrentRole() === "ADMIN";
}
