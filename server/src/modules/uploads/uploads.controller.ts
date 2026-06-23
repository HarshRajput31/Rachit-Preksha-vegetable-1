import type { NextFunction, Request, Response } from "express";
import { badRequest } from "../../utils/errors.js";
import { uploadBuffer } from "../../services/cloudinary-service.js";

/**
 * Uploads controller.
 *
 * Accepts a single multipart `file` (already validated for type/size by the
 * upload middleware), streams it to Cloudinary, and returns only the persisted
 * media references `{ url, publicId }` — Requirement 8.1.
 */
export async function uploadImage(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.file) {
      throw badRequest("No file provided");
    }
    const result = await uploadBuffer(req.file.buffer, "IMAGE", req.file.mimetype);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}
