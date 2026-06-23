/**
 * Typed fetch wrapper for the FreshVeg Connect backend.
 *
 * Responsibilities:
 *  - Resolve the backend base URL from `import.meta.env.VITE_API_BASE_URL`.
 *  - Attach the in-memory access token as a `Bearer` header (the token is also
 *    persisted to `localStorage` so it survives a page reload).
 *  - Transparently handle a single `401` by POSTing to `/api/auth/refresh`
 *    with the stored refresh token, then retrying the original request once.
 *  - Pass `FormData` bodies through untouched (no JSON content-type) so
 *    multipart uploads (voice/photo/image) work.
 *  - Parse backend error responses into a thrown `ApiError`.
 *
 * The token accessors (`setAccessToken`, `setRefreshToken`, `bootstrapTokens`,
 * `clearTokens`) are used by the auth hooks to persist credentials on login and
 * clear them on logout.
 */

import type { TokenPair } from "@/types";

const BASE = import.meta.env.VITE_API_BASE_URL ?? "";

const ACCESS_TOKEN_KEY = "freshveg.accessToken";
const REFRESH_TOKEN_KEY = "freshveg.refreshToken";

let accessToken: string | null = null;
let refreshToken: string | null = null;

const isBrowser = typeof window !== "undefined";

/** Window event broadcast whenever the stored token set changes. */
const AUTH_CHANGE_EVENT = "freshveg-auth-change";

function notifyAuthChange(): void {
  if (isBrowser) window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

/** Returns the configured backend base URL (used by the socket client too). */
export function getApiBaseUrl(): string {
  return BASE;
}

/** Sets the in-memory access token and mirrors it to localStorage. */
export function setAccessToken(token: string | null): void {
  accessToken = token;
  if (!isBrowser) return;
  if (token) window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
  else window.localStorage.removeItem(ACCESS_TOKEN_KEY);
}

/** Sets the in-memory refresh token and mirrors it to localStorage. */
export function setRefreshToken(token: string | null): void {
  refreshToken = token;
  if (!isBrowser) return;
  if (token) window.localStorage.setItem(REFRESH_TOKEN_KEY, token);
  else window.localStorage.removeItem(REFRESH_TOKEN_KEY);
}

/** Returns the current in-memory access token (or null). */
export function getAccessToken(): string | null {
  return accessToken;
}

/** Returns the current in-memory refresh token (or null). */
export function getRefreshToken(): string | null {
  return refreshToken;
}

/** Stores a freshly issued token pair (both in memory and localStorage). */
export function setTokens(tokens: TokenPair): void {
  setAccessToken(tokens.accessToken);
  setRefreshToken(tokens.refreshToken);
  notifyAuthChange();
}

/** Clears both tokens from memory and localStorage (used on logout). */
export function clearTokens(): void {
  setAccessToken(null);
  setRefreshToken(null);
  notifyAuthChange();
}

/**
 * Rehydrates the in-memory tokens from localStorage. Call this once at app
 * startup so an authenticated session survives a reload.
 */
export function bootstrapTokens(): void {
  if (!isBrowser) return;
  accessToken = window.localStorage.getItem(ACCESS_TOKEN_KEY);
  refreshToken = window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

/** Shape of the backend's standard error envelope. */
interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

/** Error thrown for any non-2xx backend response. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function toApiError(res: Response): Promise<ApiError> {
  let body: ApiErrorBody | null = null;
  try {
    body = (await res.json()) as ApiErrorBody;
  } catch {
    // Non-JSON error body; fall through to a generic message.
  }
  const code = body?.error?.code ?? "ERROR";
  const message = body?.error?.message ?? res.statusText ?? "Request failed";
  return new ApiError(res.status, code, message, body?.error?.details);
}

/**
 * Attempts to mint a new access token using the stored refresh token.
 * Returns true when refresh succeeded and the new tokens were stored.
 */
async function tryRefresh(): Promise<boolean> {
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${BASE}/api/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      clearTokens();
      return false;
    }
    const tokens = (await res.json()) as TokenPair;
    setTokens(tokens);
    return true;
  } catch {
    return false;
  }
}

function serialize(body: unknown): BodyInit | undefined {
  if (body === undefined || body === null) return undefined;
  if (body instanceof FormData) return body;
  return JSON.stringify(body);
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const isFormData = init.body instanceof FormData;
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      ...(init.body && !isFormData ? { "Content-Type": "application/json" } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init.headers,
    },
  });

  if (res.status === 401 && retry) {
    const refreshed = await tryRefresh();
    if (refreshed) return request<T>(path, init, false);
  }

  if (!res.ok) throw await toApiError(res);

  if (res.status === 204) return undefined as T;

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string, init?: RequestInit) => request<T>(path, { ...init, method: "GET" }),
  post: <T>(path: string, body?: unknown, init?: RequestInit) =>
    request<T>(path, { ...init, method: "POST", body: serialize(body) }),
  patch: <T>(path: string, body?: unknown, init?: RequestInit) =>
    request<T>(path, { ...init, method: "PATCH", body: serialize(body) }),
  del: <T>(path: string, init?: RequestInit) => request<T>(path, { ...init, method: "DELETE" }),
};

/**
 * Builds a query string from a params object, skipping undefined/empty values.
 * Returns an empty string when there are no params, or `?a=b&c=d` otherwise.
 */
export function qs(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const str = search.toString();
  return str ? `?${str}` : "";
}
