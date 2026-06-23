/**
 * Orders React Query hooks.
 *
 * Covers multi-modal order creation (cart / text / voice / photo), reads
 * (list, detail, tracking, attachment), and the admin status transition.
 * Voice/photo orders submit multipart `FormData`; creation and status changes
 * invalidate the relevant order/dashboard caches. Realtime socket events also
 * invalidate these keys (see `socket.ts`).
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, qs } from "@/lib/api-client";
import type {
  CartOrderLine,
  Order,
  OrderStatus,
  OrderTracking,
  OrdersQuery,
} from "@/types";

const ORDERS_KEY = "orders";

function invalidateOrders(queryClient: ReturnType<typeof useQueryClient>): void {
  void queryClient.invalidateQueries({ queryKey: [ORDERS_KEY] });
  void queryClient.invalidateQueries({ queryKey: ["order"] });
  void queryClient.invalidateQueries({ queryKey: ["order-tracking"] });
  void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
}

/** Creates a cart order from line items (atomic stock reservation server-side). */
export function useCreateCartOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: CartOrderLine[]) =>
      api.post<{ order: Order }>("/api/orders/cart", { items }).then((r) => r.order),
    onSuccess: () => invalidateOrders(queryClient),
  });
}

/** Creates a free-text order. */
export function useCreateTextOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (textContent: string) =>
      api.post<{ order: Order }>("/api/orders/text", { textContent }).then((r) => r.order),
    onSuccess: () => invalidateOrders(queryClient),
  });
}

/** Creates a voice order from an uploaded audio file. */
export function useCreateVoiceOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append("voice", file);
      return api.post<{ order: Order }>("/api/orders/voice", formData).then((r) => r.order);
    },
    onSuccess: () => invalidateOrders(queryClient),
  });
}

/** Creates a photo order from an uploaded image file. */
export function useCreatePhotoOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append("photo", file);
      return api.post<{ order: Order }>("/api/orders/photo", formData).then((r) => r.order);
    },
    onSuccess: () => invalidateOrders(queryClient),
  });
}

/** Lists orders (customers: own; admins: all, optionally filtered). */
export function useOrders(params: OrdersQuery = {}, enabled = true) {
  return useQuery({
    queryKey: [ORDERS_KEY, params],
    queryFn: () =>
      api
        .get<{ orders: Order[] }>(
          `/api/orders${qs({ status: params.status, customerId: params.customerId })}`,
        )
        .then((r) => r.orders),
    enabled,
  });
}

/** Fetches a single order with items, attachments, and tracking. */
export function useOrder(id: string | undefined) {
  return useQuery({
    queryKey: ["order", id],
    queryFn: () => api.get<{ order: Order }>(`/api/orders/${id}`).then((r) => r.order),
    enabled: Boolean(id),
  });
}

/** Fetches an order's chronological tracking history. */
export function useOrderTracking(id: string | undefined) {
  return useQuery({
    queryKey: ["order-tracking", id],
    queryFn: () =>
      api.get<{ tracking: OrderTracking[] }>(`/api/orders/${id}/tracking`).then((r) => r.tracking),
    enabled: Boolean(id),
  });
}

/** Advances an order's status (admin). Rejected on invalid transitions (409). */
export function useUpdateOrderStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, note }: { id: string; status: OrderStatus; note?: string }) =>
      api.patch<{ order: Order }>(`/api/orders/${id}/status`, { status, note }).then((r) => r.order),
    onSuccess: () => invalidateOrders(queryClient),
  });
}

/** Fetches an order's attachment Cloudinary URL (admin download). */
export function useOrderAttachment(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["order-attachment", id],
    queryFn: () => api.get<{ url: string }>(`/api/orders/${id}/attachment`).then((r) => r.url),
    enabled: Boolean(id) && enabled,
  });
}
