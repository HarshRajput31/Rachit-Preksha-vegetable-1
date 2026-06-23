import type { NextFunction, Request, Response } from "express";
import { unauthorized } from "../../utils/errors.js";
import * as usersService from "./users.service.js";

/**
 * Users / profile controllers.
 *
 * Each handler reads validated input (see `validate` middleware +
 * `users.schemas`), invokes the service, and shapes the HTTP response. Business
 * logic and persistence live in `users.service`.
 */

export async function getMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const profile = await usersService.getMe(req.user.id);
    res.status(200).json({ profile });
  } catch (err) {
    next(err);
  }
}

export async function updateMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const profile = await usersService.updateMe(req.user.id, req.body);
    res.status(200).json({ profile });
  } catch (err) {
    next(err);
  }
}

export async function listUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const users = await usersService.listUsers(req.query as never);
    res.status(200).json({ users });
  } catch (err) {
    next(err);
  }
}

export async function setRole(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw unauthorized("Authentication required");
    const user = await usersService.setRole(req.user.id, req.params.id, req.body);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}
