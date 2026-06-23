import { z } from "zod";

/**
 * Zod-validated environment loader.
 *
 * All backend configuration (database connection, JWT secrets/TTLs, Cloudinary
 * credentials, frontend origin, and port) is read from environment variables.
 * If any required value is missing or malformed the process exits immediately
 * with a descriptive message so misconfiguration fails fast at boot.
 */
const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  // Database
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

  // JWT
  JWT_ACCESS_SECRET: z.string().min(1, "JWT_ACCESS_SECRET is required"),
  JWT_REFRESH_SECRET: z.string().min(1, "JWT_REFRESH_SECRET is required"),
  JWT_ACCESS_TTL: z.string().min(1).default("15m"),
  JWT_REFRESH_TTL: z.string().min(1).default("7d"),

  // Cloudinary
  CLOUDINARY_CLOUD_NAME: z.string().min(1, "CLOUDINARY_CLOUD_NAME is required"),
  CLOUDINARY_API_KEY: z.string().min(1, "CLOUDINARY_API_KEY is required"),
  CLOUDINARY_API_SECRET: z.string().min(1, "CLOUDINARY_API_SECRET is required"),

  // CORS / Frontend
  FRONTEND_ORIGIN: z.string().url("FRONTEND_ORIGIN must be a valid URL"),

  // Server
  PORT: z.coerce.number().int().positive().default(4000),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");
    // Use console here directly; logger depends on nothing but we must not
    // create an import cycle and we want output even if logging is misconfigured.
    console.error(
      `\u274C Invalid environment configuration:\n${issues}\n` +
        "Set the required environment variables (see server/.env.example) and restart.",
    );
    process.exit(1);
  }

  return parsed.data;
}

export const env: Env = loadEnv();

export const isProduction = env.NODE_ENV === "production";
export const isTest = env.NODE_ENV === "test";
