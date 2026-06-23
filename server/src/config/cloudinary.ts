import { v2 as cloudinary } from "cloudinary";
import { env } from "./env.js";

/**
 * Cloudinary SDK configuration.
 *
 * Credentials are read from the validated environment (`CLOUDINARY_CLOUD_NAME`,
 * `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`). `secure: true` ensures the
 * SDK returns HTTPS `secure_url`s, which are the only media references the
 * backend persists.
 */
cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

export { cloudinary };
