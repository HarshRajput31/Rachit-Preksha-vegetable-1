import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { useOrder, useOrders, useOrderTracking } from "@/lib/api/orders";
import { isAuthenticated } from "@/lib/auth";
import {
  ORDER_STATUS_SEQUENCE,
  orderStatusLabel,
  type OrderStatus,
} from "@/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/tracking")({
  component: TrackingPage,
  head: () => ({ meta: [{ title: "Order Tracking — FreshVeg Connect" }] }),
});

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "—";
  }
}

function TrackingPage() {
  const authed = isAuthenticated();
  const { data: orders, isLoading } = useOrders({}, authed);
  const [selectedId, setSelectedId] = useState<string | undefined>();

  const activeId = selectedId ?? orders?.[0]?.id;
  const { data: order } = useOrder(activeId);
  const { data: tracking } = useOrderTracking(activeId);

  const trackingByStatus = new Map<OrderStatus, string>();
  for (const t of tracking ?? []) trackingByStatus.set(t.status, t.createdAt);

  return (
    <MobileShell>
      <StatusBar />
      <header className="flex items-center justify-between px-5 pt-2">
        <Link to="/home" className="rounded-xl border border-border p-2"><ChevronLeft className="h-4 w-4" /></Link>
        <div className="text-sm font-bold">Order Tracking</div>
        <div className="w-8" />
      </header>

      <div className="px-5 mt-4">
        {!authed ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
            <Link to="/auth" className="font-semibold text-primary">Sign in</Link> to track your orders.
          </div>
        ) : isLoading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : !orders || orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
            No orders yet. <Link to="/catalog" className="font-semibold text-primary">Place your first order</Link>.
          </div>
        ) : (
          <>
            {orders.length > 1 && (
              <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
                {orders.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => setSelectedId(o.id)}
                    className={cn(
                      "shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition",
                      o.id === activeId ? "bg-primary text-primary-foreground" : "border border-border bg-card text-foreground/70"
                    )}
                  >
                    #{o.id.slice(-6)}
                  </button>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-muted-foreground">Order</div>
                  <div className="text-base font-extrabold">#{(order?.id ?? activeId ?? "").slice(-6)}</div>
                </div>
                {order && (
                  <span className="rounded-full chip-leaf px-3 py-1 text-[11px] font-semibold">{orderStatusLabel(order.status)}</span>
                )}
              </div>
              <div className="mt-3 text-[11px] text-muted-foreground">Total</div>
              <div className="text-sm font-bold">₹{order?.total ?? 0} · {order?.items.length ?? 0} items</div>
            </div>

            <h3 className="mt-6 mb-3 text-sm font-bold">Delivery timeline</h3>
            <ol className="relative pl-6">
              <span className="absolute left-[10px] top-1 bottom-1 w-px bg-border" />
              {ORDER_STATUS_SEQUENCE.map((status) => {
                const at = trackingByStatus.get(status);
                const done = Boolean(at);
                const active = order?.status === status;
                return (
                  <li key={status} className="relative mb-5 last:mb-0">
                    <span
                      className={cn(
                        "absolute -left-6 mt-0.5 grid h-5 w-5 place-items-center rounded-full border-2",
                        done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"
                      )}
                    >
                      {done && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <div className={cn("text-sm font-semibold", active && "text-primary")}>{orderStatusLabel(status)}</div>
                    <div className="text-[11px] text-muted-foreground">{at ? formatTime(at) : "—"}</div>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
    </MobileShell>
  );
}
