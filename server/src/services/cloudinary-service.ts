import { Readable } from "node:stream";
import type { AttachmentType } from "@prisma/client";
import { cloudinary } from "../config/cloudinary.js";
import { internal } from "../utils/errors.js";

/**
 * Cloudinary upload service.
 *
 * Streams an in-memory file buffer to Cloudinary and returns only the
 * persisted references (`secure_url` + `publicId`). No binary content is ever
 * stored in the database — Requirement 8.1.
 *
 * Per-type allowed MIME types and size caps are exported so the upload
 * middleware (`middleware/upload.ts`) can reject invalid files with HTTP 400
 * *before* any Cloudinary call is made — Requirements 4.5 / 8.2.
 */

/** Allowed MIME types per attachment kind. */
export const ALLOWED_MIME: Record<AttachmentType, string[]> = {
  IMAGE: ["image/jpeg", "image/png", "image/webp"],
  PHOTO: ["image/jpeg", "image/png", "image/webp"],
  VOICE: ["audio/mpeg", "audio/wav", "audio/x-wav", "audio/mp4", "audio/x-m4a"],
};

/** Maximum upload size (bytes) per attachment kind. */
export const MAX_BYTES: Record<AttachmentType, number> = {
  IMAGE: 5_000_000,
  PHOTO: 5_000_000,
  VOICE: 10_000_000,
};

/** Destination folder in Cloudinary per attachment kind. */
export const FOLDER: Record<AttachmentType, string> = {
  IMAGE: "freshveg/images",
  PHOTO: "freshveg/photos",
  VOICE: "freshveg/voice",
};

export interface UploadResult {
  url: string;
  publicId: string;
}

/**
 * Uploads a file buffer to Cloudinary using a streaming upload.
 *
 * Audio (VOICE) is uploaded under the `video` resource type — Cloudinary
 * processes audio through its video pipeline — while photos/images use the
 * `image` resource type.
 */
export async function uploadBuffer(
  buffer: Buffer,
  type: AttachmentType,
  _mimeType: string,
): Promise<UploadResult> {
  return new Promise<UploadResult>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: FOLDER[type],
        resource_type: type === "VOICE" ? "video" : "image",
      },
      (err, result) => {
        if (err || !result) {
          reject(internal("Media upload failed", err?.message));
          return;
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    Readable.from(buffer).pipe(stream);
  });
}
