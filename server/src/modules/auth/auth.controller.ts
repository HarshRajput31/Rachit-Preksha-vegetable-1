import type { Request, Response, NextFunction } from "express";
import * as authService from "./auth.service.js";
import { unauthorized } from "../../utils/errors.js";

/**
 * Auth controllers.
 *
 * Each handler reads the already-validated request body (see `validate`
 * middleware + `auth.schemas`), invokes the service layer, and shapes the HTTP
 * response. Business logic and persistence live in `auth.service`.
 */

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.register(req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.login(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const tokens = await authService.refresh(req.body);
    res.status(200).json(tokens);
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      throw unauthorized("Authentication required");
    }
    await authService.logout(req.user.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await authService.forgotPassword(req.body);
    // Respond identically regardless of whether the email exists; never expose
    // the reset token in the HTTP response.
    res.status(200).json({ ok: result.ok });
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await authService.resetPassword(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
