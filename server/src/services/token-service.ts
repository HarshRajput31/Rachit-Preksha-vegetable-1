import jwt, { type JwtPayload, type SignOptions } from "jsonwebtoken";
import bcrypt from "bcrypt";
import type { Role } from "@prisma/client";
import { env } from "../config/env.js";
import { unauthorized } from "../utils/errors.js";

/**
 * Token + hashing service.
 *
 * Centralizes all JWT signing/verification and bcrypt hashing used by the auth
 * module:
 *  - Access tokens: signed with `JWT_ACCESS_SECRET`, short TTL (`JWT_ACCESS_TTL`).
 *  - Refresh tokens: signed with `JWT_REFRESH_SECRET`, long TTL (`JWT_REFRESH_TTL`).
 *    A bcrypt hash of the issued refresh token is persisted in
 *    `User.refreshTokenHash`; rotation issues a fresh pair (single-use).
 *  - Passwords and refresh tokens are hashed with bcrypt (cost >= 10).
 */

/** Bcrypt cost factor. Must be >= 10 per the security design. */
export const BCRYPT_COST = 12;

/** Claims embedded in every signed JWT. */
export interface TokenPayload {
  /** Subject — the user id. */
  sub: string;
  /** The user's role, used by RBAC and socket room assignment. */
  role: Role;
}

/** A freshly minted access + refresh token pair. */
export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

// jsonwebtoken's `expiresIn` accepts a number (seconds) or a duration string
// such as "15m" / "7d". The env values are validated as non-empty strings.
const accessSignOptions: SignOptions = {
  expiresIn: env.JWT_ACCESS_TTL as SignOptions["expiresIn"],
};
const refreshSignOptions: SignOptions = {
  expiresIn: env.JWT_REFRESH_TTL as SignOptions["expiresIn"],
};

function isTokenPayload(value: unknown): value is JwtPayload & TokenPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as Record<string, unknown>).sub === "string" &&
    typeof (value as Record<string, unknown>).role === "string"
  );
}

// --- JWT signing ---------------------------------------------------------

/** Signs a short-lived access token carrying `{ sub, role }`. */
export function signAccessToken(payload: TokenPayload): string {
  return jwt.sign(
    { sub: payload.sub, role: payload.role },
    env.JWT_ACCESS_SECRET,
    accessSignOptions,
  );
}

/** Signs a long-lived refresh token carrying `{ sub, role }`. */
export function signRefreshToken(payload: TokenPayload): string {
  return jwt.sign(
    { sub: payload.sub, role: payload.role },
    env.JWT_REFRESH_SECRET,
    refreshSignOptions,
  );
}

/** Signs both tokens at once. */
export function signTokenPair(payload: TokenPayload): TokenPair {
  return {
    accessToken: signAccessToken(payload),
    refreshToken: signRefreshToken(payload),
  };
}

// --- JWT verification ----------------------------------------------------

/**
 * Verifies an access token's signature and expiry.
 * @throws {AppError} 401 when the token is missing, malformed, or expired.
 */
export function verifyAccessToken(token: string | undefined | null): TokenPayload {
  if (!token) throw unauthorized("Missing access token");
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET);
    if (!isTokenPayload(decoded)) throw unauthorized("Invalid access token");
    return { sub: decoded.sub, role: decoded.role };
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError || err instanceof jwt.TokenExpiredError) {
      throw unauthorized("Invalid or expired access token");
    }
    throw err;
  }
}

/**
 * Verifies a refresh token's signature and expiry.
 * @throws {AppError} 401 when the token is missing, malformed, or expired.
 */
export function verifyRefreshToken(token: string | undefined | null): TokenPayload {
  if (!token) throw unauthorized("Missing refresh token");
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET);
    if (!isTokenPayload(decoded)) throw unauthorized("Invalid refresh token");
    return { sub: decoded.sub, role: decoded.role };
  } catch (err) {
    if (err instanceof jwt.JsonWebTokenError || err instanceof jwt.TokenExpiredError) {
      throw unauthorized("Invalid or expired refresh token");
    }
    throw err;
  }
}

// --- bcrypt helpers ------------------------------------------------------

/** Hashes a plaintext password with bcrypt (cost >= 10). */
export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

/** Compares a plaintext password against a stored bcrypt hash. */
export function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** Hashes a refresh token (or reset token) with bcrypt for at-rest storage. */
export function hashToken(token: string): Promise<string> {
  return bcrypt.hash(token, BCRYPT_COST);
}

/**
 * Compares a presented token against a stored bcrypt hash. Returns `false`
 * (never throws) when no hash is stored, so callers can treat a missing hash
 * as an invalidated/absent token.
 */
export async function compareToken(
  token: string,
  hash: string | null | undefined,
): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(token, hash);
}

/**
 * Refresh rotation helper: verifies the presented refresh token, then issues a
 * brand-new access + refresh pair (single-use rotation). The caller is
 * responsible for persisting `bcrypt(newRefreshToken)` so the previous token
 * can no longer be replayed.
 */
export function rotateTokenPair(payload: TokenPayload): TokenPair {
  return signTokenPair(payload);
}
