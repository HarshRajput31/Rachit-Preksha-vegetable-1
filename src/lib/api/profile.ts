/**
 * Profile React Query hooks.
 *
 * `useProfile` reads the authenticated user's profile (`GET /api/users/me`);
 * `useUpdateProfile` patches it (`PATCH /api/users/me`) and refreshes the
 * cached profile on success. The backend wraps the user in `{ profile }`.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { Profile, UpdateProfilePayload } from "@/types";

const PROFILE_KEY = ["profile"] as const;

/** Fetches the current authenticated user's profile. */
export function useProfile(enabled = true) {
  return useQuery({
    queryKey: PROFILE_KEY,
    queryFn: () => api.get<{ profile: Profile }>("/api/users/me").then((r) => r.profile),
    enabled,
  });
}

/** Updates the current user's profile and refreshes the cached value. */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) =>
      api.patch<{ profile: Profile }>("/api/users/me", payload).then((r) => r.profile),
    onSuccess: (profile) => {
      queryClient.setQueryData(PROFILE_KEY, profile);
    },
  });
}
