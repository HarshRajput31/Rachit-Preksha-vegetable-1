import rateLimit from "express-rate-limit";
import { codeForStatus } from "../utils/errors.js";

/**
 * Rate limiting for authentication endpoints.
 *
 * `express-rate-limit` caps requests per IP over a fixed window to blunt
 * credential-stuffing and brute-force attempts against `/api/auth/*`
 * (Requirement 11.3). When the limit is exceeded the limiter responds with
 * HTTP 429 in the standard error JSON shape used across the API:
 *   { "error": { "code": "TOO_MANY_REQUESTS", "message": "..." } }
 */
const WINDOW_MS = 60_000; // 1 minute
const MAX_REQUESTS = 10; // per window per IP

export const authRateLimiter = rateLimit({
  windowMs: WINDOW_MS,
  max: MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: codeForStatus(429),
        message: "Too many requests, please try again later.",
      },
    });
  },
});

export default authRateLimiter;
