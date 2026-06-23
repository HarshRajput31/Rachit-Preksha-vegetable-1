/**
 * Admin users React Query hooks.
 *
 * `useUsers` lists users with an optional role/search filter
 * (`GET /api/users`); `useUpdateUserRole` promotes/demotes a user
 * (`PATCH /api/users/:id/role`) and refreshes the cached list on success.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, qs } from "@/lib/api-client";
import type { Role, User, UsersQuery } from "@/types";

const USERS_KEY = "users";

/** Lists users, optionally filtered by role and/or free-text search (admin). */
export function useUsers(params: UsersQuery = {}, enabled = true) {
  return useQuery({
    queryKey: [USERS_KEY, params],
    queryFn: () =>
      api
        .get<{ users: User[] }>(`/api/users${qs({ role: params.role, search: params.search })}`)
        .then((r) => r.users),
    enabled,
  });
}

/** Updates a user's role and refreshes the cached users list (admin, audited). */
export function useUpdateUserRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) =>
      api.patch<{ user: User }>(`/api/users/${id}/role`, { role }).then((r) => r.user),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [USERS_KEY] });
    },
  });
}
