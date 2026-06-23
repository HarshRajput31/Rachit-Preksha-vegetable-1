/**
 * Authentication React Query hooks.
 *
 * Login and register persist the returned token pair (so subsequent requests
 * are authenticated and the session survives a reload); logout clears the
 * tokens, tears down the realtime socket, and resets the React Query cache.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, setTokens, clearTokens } from "@/lib/api-client";
import { disconnectSocket } from "@/lib/api/socket";
import type {
  AuthResult,
  ForgotPasswordPayload,
  LoginPayload,
  RegisterPayload,
} from "@/types";

/** Logs in and stores the issued access + refresh tokens on success. */
export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: LoginPayload) => api.post<AuthResult>("/api/auth/login", payload),
    onSuccess: (result) => {
      setTokens(result);
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}

/** Registers a new customer and stores the issued tokens on success. */
export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RegisterPayload) => api.post<AuthResult>("/api/auth/register", payload),
    onSuccess: (result) => {
      setTokens(result);
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}

/** Requests a password reset. Always resolves with `{ ok: true }`. */
export function useForgotPassword() {
  return useMutation({
    mutationFn: (payload: ForgotPasswordPayload) =>
      api.post<{ ok: boolean }>("/api/auth/forgot-password", payload),
  });
}

/** Logs out: invalidates the refresh token server-side, then clears local state. */
export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<void>("/api/auth/logout", {}),
    onSettled: () => {
      // Clear tokens and realtime connection regardless of server outcome.
      clearTokens();
      disconnectSocket();
      queryClient.clear();
    },
  });
}
