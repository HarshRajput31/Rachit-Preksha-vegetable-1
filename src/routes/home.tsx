import { createFileRoute, Link } from "@tanstack/react-router";
import { Menu, ChevronRight, Loader2 } from "lucide-react";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { useVegetables } from "@/lib/api/vegetables";
import { useOrders } from "@/lib/api/orders";
import { useProfile } from "@/lib/api/profile";
import { useDashboardMetrics } from "@/lib/api/dashboard";
import { isAdmin, isAuthenticated } from "@/lib/auth";
import { orderStatusLabel, type StockStatus } from "@/types";

export const Route = createFileRoute("/home")({
  component: HomePage,
  head: () => ({ meta: [{ title: "Home — FreshVeg Connect" }] }),
});

const STOCK_CHIP_LABEL: Record<StockStatus, string> = {
  Active: "In Stock",
  "Low Stock": "Low Stock",
  Out: "Out of Stock",
};

function HomePage() {
  const authed = isAuthenticated();
  const admin = isAdmin();
  const { data: profile } = useProfile(authed);
  const { data: catalog, isLoading: vegLoading } = useVegetables({ pageSize: 4 });
  const { data: orders, isLoading: ordersLoading } = useOrders({}, authed);
  const { data: metrics } = useDashboardMetrics(admin);

  const featured = catalog?.items.slice(0, 2) ?? [];
  const recentOrders = orders?.slice(0, 2) ?? [];
  const firstName = profile?.fullName?.split(" ")[0];

  return (
    <MobileShell>
      <StatusBar />
      <header className="flex items-center justify-between px-5 pt-2">
        <button className="rounded-xl border border-border p-2"><Menu className="h-4 w-4" /></button>
        <div className="h-10 w-10 rounded-full bg-primary-soft border-2 border-primary text-primary grid place-items-center text-xs font-bold">
          {firstName ? firstName.slice(0, 2).toUpperCase() : "FV"}
        </div>
      </header>

      <section className="px-5 pt-3">
        <h1 className="text-2xl font-extrabold leading-tight">
          Good Morning,<br />{firstName ?? "Friend"}!
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">Today's harvest just arrived — pick your favorites.</p>
      </section>

      {admin && metrics && (
        <section className="px-5 mt-4 grid grid-cols-3 gap-2">
          {[
            { label: "Orders", val: metrics.totalOrders },
            { label: "Pending", val: metrics.pendingOrders },
            { label: "Revenue", val: `₹${metrics.totalRevenue}` },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border border-border bg-card p-3 text-center shadow-[var(--shadow-soft)]">
              <div className="text-base font-extrabold text-primary">{s.val}</div>
              <div className="text-[10px] text-muted-foreground">{s.label}</div>
            </div>
          ))}
        </section>
      )}

      <section className="px-5 mt-5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-bold">Available</h3>
          <Link to="/catalog" className="text-xs font-semibold text-primary inline-flex items-center">View all <ChevronRight className="h-3 w-3" /></Link>
        </div>
        {vegLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
        ) : featured.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-6 text-center text-xs text-muted-foreground">No vegetables available right now.</div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {featured.map((v) => (
              <Link to="/catalog" key={v.id} className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
                <div className="text-3xl">{v.emoji}</div>
                <div className="mt-2 text-sm font-bold">{v.name}</div>
                <div className="text-[11px] text-muted-foreground">₹{v.pricePerKg}/kg • {v.stockKg}kg</div>
                <span className="mt-2 inline-block rounded-full chip-leaf px-2 py-0.5 text-[10px] font-semibold">{STOCK_CHIP_LABEL[v.status]}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="px-5 mt-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-bold">Recent Orders</h3>
          <Link to="/tracking" className="text-xs font-semibold text-primary">Track</Link>
        </div>
        {!authed ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-6 text-center text-xs text-muted-foreground">
            <Link to="/auth" className="font-semibold text-primary">Sign in</Link> to see your orders.
          </div>
        ) : ordersLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
        ) : recentOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-6 text-center text-xs text-muted-foreground">No orders yet.</div>
        ) : (
          <div className="space-y-2.5">
            {recentOrders.map((o) => (
              <Link to="/tracking" key={o.id} className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
                <div>
                  <div className="text-sm font-bold">Order #{o.id.slice(-6)}</div>
                  <div className="text-[11px] text-muted-foreground">{orderStatusLabel(o.status)} • {o.items.length} items</div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            ))}
          </div>
        )}
      </section>
    </MobileShell>
  );
}
