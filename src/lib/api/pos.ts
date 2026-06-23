/**
 * Point-of-Sale React Query hooks (admin).
 *
 * `usePosSales` lists recorded walk-in sales (optionally date-filtered),
 * `usePosSale` reads one, and `useCreatePosSale` records a new sale (atomic
 * stock reduction server-side; rejected with 400 on over-stock). `invoicePdfUrl`
 * builds the URL of a sale's printable PDF invoice.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, qs, getApiBaseUrl } from "@/lib/api-client";
import type { CreatePosSaleLine, POSSale, PosSalesQuery } from "@/types";

const POS_KEY = "pos-sales";

/** Lists POS sales, optionally constrained to a `from`/`to` date range. */
export function usePosSales(params: PosSalesQuery = {}, enabled = true) {
  return useQuery({
    queryKey: [POS_KEY, params],
    queryFn: () =>
      api
        .get<{ sales: POSSale[] }>(`/api/pos/sales${qs({ from: params.from, to: params.to })}`)
        .then((r) => r.sales),
    enabled,
  });
}

/** Reads a single POS sale by id. */
export function usePosSale(id: string | undefined) {
  return useQuery({
    queryKey: [POS_KEY, "detail", id],
    queryFn: () => api.get<{ sale: POSSale }>(`/api/pos/sales/${id}`).then((r) => r.sale),
    enabled: Boolean(id),
  });
}

/** Records a new POS sale and refreshes the sales + inventory caches. */
export function useCreatePosSale() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (items: CreatePosSaleLine[]) =>
      api
        .post<{ sale: POSSale; invoiceNo: string }>("/api/pos/sales", { items })
        .then((r) => r.sale),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [POS_KEY] });
      void queryClient.invalidateQueries({ queryKey: ["inventory"] });
      void queryClient.invalidateQueries({ queryKey: ["vegetables"] });
    },
  });
}

/** Builds the URL of a sale's printable PDF invoice (`application/pdf`). */
export function invoicePdfUrl(saleId: string): string {
  return `${getApiBaseUrl()}/api/pos/sales/${saleId}/invoice.pdf`;
}
