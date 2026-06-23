/**
 * Notifications React Query hooks.
 *
 * `useNotifications` lists the authenticated user's notifications (newest
 * first); `useMarkRead` / `useMarkAllRead` flip the read flag and refresh the
 * cache. Realtime `newNotification` socket events also invalidate the list
 * (see `socket.ts`).
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { Notification } from "@/types";

const NOTIFICATIONS_KEY = "notifications";

/** Lists the current user's notifications, newest first. */
export function useNotifications(enabled = true) {
  return useQuery({
    queryKey: [NOTIFICATIONS_KEY],
    queryFn: () =>
      api.get<{ notifications: Notification[] }>("/api/notifications").then((r) => r.notifications),
    enabled,
  });
}

/** Marks a single notification as read. */
export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api
        .patch<{ notification: Notification }>(`/api/notifications/${id}/read`)
        .then((r) => r.notification),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [NOTIFICATIONS_KEY] });
    },
  });
}

/** Marks all of the current user's notifications as read. */
export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.patch<{ ok: true; count: number }>("/api/notifications/read-all"),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [NOTIFICATIONS_KEY] });
    },
  });
}
