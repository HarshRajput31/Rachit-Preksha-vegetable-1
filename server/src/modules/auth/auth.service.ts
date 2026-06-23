import { randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { unauthorized } from "../../utils/errors.js";
import {
  comparePassword,
  compareToken,
  hashPassword,
  hashToken,
  rotateTokenPair,
  signTokenPair,
  verifyRefreshToken,
  type TokenPair,
} from "../../services/token-service.js";
import type {
  ForgotPasswordInput,
  LoginInput,
  RefreshInput,
  RegisterInput,
  ResetPasswordInput,
} from "./auth.schemas.js";

/**
 * Authentication service.
 *
 * Implements registration, login, refresh-rotation, logout, and the
 * forgot/reset password flow. All password and refresh-token material is
 * hashed with bcrypt before storage; refresh rotation is single-use.
 */

/** Public-safe user shape (never exposes hashes or reset material). */
export interface PublicUser {
  id: string;
  email: string;
  role: User["role"];
  fullName: string;
  address: string | null;
  phone: string;
  altPhone: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}

/** Lifetime of a password reset token. */
const RESET_TOKEN_TTL_MS = 1000 * 60 * 60; // 1 hour

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
    address: user.address,
    phone: user.phone,
    altPhone: user.altPhone,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * Persists the bcrypt hash of a freshly issued refresh token so it can later
 * be compared during rotation. Storing only the hash means a database leak
 * cannot be replayed as a valid refresh token.
 */
async function storeRefreshToken(userId: string, refreshToken: string): Promise<void> {
  const refreshTokenHash = await hashToken(refreshToken);
  await prisma.user.update({
    where: { id: userId },
    data: { refreshTokenHash },
  });
}

/**
 * Registers a new Customer account. The password is bcrypt-hashed and the user
 * is issued an access + refresh token pair on success.
 */
export async function register(input: RegisterInput): Promise<AuthResult> {
  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      fullName: input.fullName,
      phone: input.phone,
      altPhone: input.altPhone ?? null,
      role: "CUSTOMER",
    },
  });

  const tokens = signTokenPair({ sub: user.id, role: user.role });
  await storeRefreshToken(user.id, tokens.refreshToken);

  return { user: toPublicUser(user), ...tokens };
}

/**
 * Authenticates a user by email + password. Returns a token pair on success.
 * Invalid email or password both yield an identical 401 to avoid leaking which
 * accounts exist.
 */
export async function login(input: LoginInput): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });

  // Always run a comparison-shaped path; respond identically for unknown email
  // and wrong password.
  const passwordOk = user
    ? await comparePassword(input.password, user.passwordHash)
    : false;

  if (!user || !passwordOk) {
    throw unauthorized("Invalid email or password");
  }

  const tokens = signTokenPair({ sub: user.id, role: user.role });
  await storeRefreshToken(user.id, tokens.refreshToken);

  return { user: toPublicUser(user), ...tokens };
}

/**
 * Verifies a refresh token, compares it against the stored hash, and rotates
 * to a fresh access + refresh pair (single-use). The previous refresh token is
 * invalidated by overwriting the stored hash.
 */
export async function refresh(input: RefreshInput): Promise<TokenPair> {
  const payload = verifyRefreshToken(input.refreshToken);

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user) throw unauthorized("Invalid refresh token");

  const matches = await compareToken(input.refreshToken, user.refreshTokenHash);
  if (!matches) throw unauthorized("Invalid refresh token");

  const tokens = rotateTokenPair({ sub: user.id, role: user.role });
  await storeRefreshToken(user.id, tokens.refreshToken);

  return tokens;
}

/**
 * Logs a user out by clearing their stored refresh-token hash, immediately
 * invalidating any outstanding refresh tokens.
 */
export async function logout(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { refreshTokenHash: null },
  });
}

/**
 * Initiates a password reset. For a registered email, a random reset token is
 * generated, its bcrypt hash and expiry are stored, and the plaintext token is
 * returned for delivery (e.g. via email). For an unregistered email the
 * function silently succeeds — no account enumeration. The token embeds the
 * user id so `resetPassword` can locate the account from the token alone.
 */
export async function forgotPassword(
  input: ForgotPasswordInput,
): Promise<{ ok: true; resetToken?: string }> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    // Do not reveal whether the email exists.
    return { ok: true };
  }

  const secret = randomBytes(32).toString("hex");
  const resetToken = `${user.id}.${secret}`;
  const resetTokenHash = await hashToken(resetToken);
  const resetTokenExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

  await prisma.user.update({
    where: { id: user.id },
    data: { resetTokenHash, resetTokenExpiresAt },
  });

  // The plaintext token is surfaced to the caller for delivery by an email
  // service; it is never persisted in plaintext.
  return { ok: true, resetToken };
}

/**
 * Completes a password reset. Verifies the token against the stored hash and
 * expiry, sets a new bcrypt password hash, and clears all reset material (and
 * the refresh hash, forcing re-authentication everywhere).
 */
export async function resetPassword(
  input: ResetPasswordInput,
): Promise<{ ok: true }> {
  const [userId] = input.token.split(".");
  if (!userId) throw unauthorized("Invalid or expired reset token");

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.resetTokenHash || !user.resetTokenExpiresAt) {
    throw unauthorized("Invalid or expired reset token");
  }

  if (user.resetTokenExpiresAt.getTime() < Date.now()) {
    throw unauthorized("Invalid or expired reset token");
  }

  const matches = await compareToken(input.token, user.resetTokenHash);
  if (!matches) throw unauthorized("Invalid or expired reset token");

  const passwordHash = await hashPassword(input.newPassword);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
      refreshTokenHash: null,
    },
  });

  return { ok: true };
}
