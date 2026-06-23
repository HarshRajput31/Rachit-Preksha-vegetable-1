import { isProduction } from "./env.js";

/**
 * Minimal structured logger.
 *
 * Avoids extra dependencies while providing leveled, timestamped output.
 * In production, debug logs are suppressed. Logs are emitted as single-line
 * JSON when in production (machine-friendly for log aggregators) and as
 * readable text in development.
 */

type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const minLevel: LogLevel = isProduction ? "info" : "debug";

function shouldLog(level: LogLevel): boolean {
  return LEVEL_ORDER[level] >= LEVEL_ORDER[minLevel];
}

function emit(level: LogLevel, message: string, meta?: unknown): void {
  if (!shouldLog(level)) return;

  const timestamp = new Date().toISOString();

  if (isProduction) {
    const payload: Record<string, unknown> = { timestamp, level, message };
    if (meta !== undefined) payload.meta = meta;
    const line = JSON.stringify(payload);
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
    return;
  }

  const prefix = `[${timestamp}] ${level.toUpperCase()}`;
  if (level === "error") console.error(prefix, message, meta ?? "");
  else if (level === "warn") console.warn(prefix, message, meta ?? "");
  else console.log(prefix, message, meta ?? "");
}

export const logger = {
  debug: (message: string, meta?: unknown) => emit("debug", message, meta),
  info: (message: string, meta?: unknown) => emit("info", message, meta),
  warn: (message: string, meta?: unknown) => emit("warn", message, meta),
  error: (message: string, meta?: unknown) => emit("error", message, meta),
};

export type Logger = typeof logger;
