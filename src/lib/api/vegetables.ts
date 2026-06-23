/**
 * Vegetable catalog + cart React Query hooks.
 *
 * Catalog reads (`useVegetables`, `useVegetable`) are public; the admin CRUD
 * mutations submit multipart `FormData` (so an optional image file can be
 * attached) and invalidate the catalog/inventory caches on success. Cart hooks
 * operate on the authenticated customer's own cart.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, qs } from "@/lib/api-client";
import type { CatalogQuery, Cart, Vegetable, VegetablePage } from "@/types";

const VEGETABLES_KEY = "vegetables";
const CART_KEY = "cart";

/** Lists catalog vegetables with optional search/filter/pagination. */
export function useVegetables(params: CatalogQuery = {}) {
  return useQuery({
    queryKey: [VEGETABLES_KEY, params],
    queryFn: () =>
      api.get<VegetablePage>(
        `/api/vegetables${qs({
          search: params.search,
          category: params.category,
          status: params.status,
          page: params.page,
          pageSize: params.pageSize,
        })}`,
      ),
  });
}

/** Fetches a single vegetable by id. */
export function useVegetable(id: string | undefined) {
  return useQuery({
    queryKey: [VEGETABLES_KEY, "detail", id],
    queryFn: () => api.get<{ vegetable: Vegetable }>(`/api/vegetables/${id}`).then((r) => r.vegetable),
    enabled: Boolean(id),
  });
}

function invalidateCatalog(queryClient: ReturnType<typeof useQueryClient>): void {
  void queryClient.invalidateQueries({ queryKey: [VEGETABLES_KEY] });
  void queryClient.invalidateQueries({ queryKey: ["inventory"] });
}

/** Creates a vegetable from multipart form data (admin). */
export function useCreateVegetable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) =>
      api.post<{ vegetable: Vegetable }>("/api/vegetables", formData).then((r) => r.vegetable),
    onSuccess: () => invalidateCatalog(queryClient),
  });
}

/** Updates a vegetable from multipart form data (admin). */
export function useUpdateVegetable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, formData }: { id: string; formData: FormData }) =>
      api.patch<{ vegetable: Vegetable }>(`/api/vegetables/${id}`, formData).then((r) => r.vegetable),
    onSuccess: () => invalidateCatalog(queryClient),
  });
}

/** Deletes a vegetable (admin). */
export function useDeleteVegetable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.del<void>(`/api/vegetables/${id}`),
    onSuccess: () => invalidateCatalog(queryClient),
  });
}

/** Reads the authenticated customer's cart. */
export function useCart(enabled = true) {
  return useQuery({
    queryKey: [CART_KEY],
    queryFn: () => api.get<Cart>("/api/cart"),
    enabled,
  });
}

/** Adds (or sets) a vegetable line in the customer's cart. */
export function useAddToCart() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { vegetableId: string; quantityKg: number }) =>
      api.post<{ cart: Cart }>("/api/cart/items", input).then((r) => r.cart),
    onSuccess: (cart) => queryClient.setQueryData([CART_KEY], cart),
  });
}

/** Updates the quantity of an existing cart line. */
export function useUpdateCartItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ vegetableId, quantityKg }: { vegetableId: string; quantityKg: number }) =>
      api
        .patch<{ cart: Cart }>(`/api/cart/items/${vegetableId}`, { quantityKg })
        .then((r) => r.cart),
    onSuccess: (cart) => queryClient.setQueryData([CART_KEY], cart),
  });
}

/** Removes a line from the customer's cart. */
export function useRemoveCartItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vegetableId: string) =>
      api.del<{ cart: Cart }>(`/api/cart/items/${vegetableId}`).then((r) => r.cart),
    onSuccess: (cart) => queryClient.setQueryData([CART_KEY], cart),
  });
}
