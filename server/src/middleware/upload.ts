import type { RequestHandler } from "express";
import multer, { MulterError } from "multer";
import type { AttachmentType } from "@prisma/client";
import { AppError } from "../utils/errors.js";
import { ALLOWED_MIME, MAX_BYTES } from "../services/cloudinary-service.js";

/**
 * Upload middleware (multer, in-memory storage).
 *
 * Files are buffered in memory so the buffer can be streamed straight to
 * Cloudinary. Two guards reject invalid uploads with HTTP 400 *before* any
 * Cloudinary call:
 *  - `fileFilter` checks the MIME type against the per-type allow-list.
 *  - `limits.fileSize` enforces the per-type size cap.
 *
 * Requirements 4.5 / 8.2.
 */

function buildUploader(type: AttachmentType) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_BYTES[type] },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_MIME[type].includes(file.mimetype)) {
        cb(null, true);
        return;
      }
      cb(
        new AppError(
          400,
          `Unsupported file type '${file.mimetype}' for ${type} upload`,
          { allowed: ALLOWED_MIME[type] },
        ),
      );
    },
  });
}

/**
 * Translates multer's own errors (e.g. `LIMIT_FILE_SIZE`) into our `AppError`
 * 400 shape, and passes through `AppError`s raised by the file filter. Wrapped
 * around each multer handler so violations short-circuit cleanly.
 */
const handleUploadErrors =
  (handler: RequestHandler): RequestHandler =>
  (req, res, next) => {
    handler(req, res, (err: unknown) => {
      if (err instanceof MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          next(new AppError(400, "Uploaded file exceeds the maximum allowed size"));
          return;
        }
        next(new AppError(400, err.message));
        return;
      }
      next(err);
    });
  };

/** Accepts a single file under `field`, validated for the given `type`. */
export function uploadSingle(field: string, type: AttachmentType): RequestHandler {
  return handleUploadErrors(buildUploader(type).single(field));
}

/**
 * Like `uploadSingle` but used for create/update endpoints where the image
 * field is optional — multer's `.single()` already tolerates a missing file.
 */
export function uploadOptionalSingle(field: string, type: AttachmentType): RequestHandler {
  return handleUploadErrors(buildUploader(type).single(field));
}
