import { Router } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import { uploadSingle } from "../../middleware/upload.js";
import * as uploadsController from "./uploads.controller.js";

/**
 * Uploads router, mounted under `/api/uploads` in `app.ts`.
 *
 *  - `POST /image` — admin uploads a single image file (multipart `file`),
 *    returning `{ url, publicId }`. The upload middleware validates MIME type
 *    and size before the controller streams the buffer to Cloudinary.
 */
export const uploadsRouter: Router = Router();

uploadsRouter.post(
  "/image",
  requireAuth,
  requireRole("ADMIN"),
  uploadSingle("file", "IMAGE"),
  uploadsController.uploadImage,
);

export default uploadsRouter;
