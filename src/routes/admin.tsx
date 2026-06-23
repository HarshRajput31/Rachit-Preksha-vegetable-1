import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin-shell";
import { TrendingUp, Users, ShoppingBag, Leaf, Plus } from "lucide-react";
import { orders } from "@/lib/mock-data";

export const Route = createFileRoute("/admin")({
  component: AdminLayout,
  head: () => ({ meta: [{ title: "Admin Dashboard — FreshVeg Connect" }] }),
});

function AdminLayout() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  if (path !== "/admin") return <Outlet />;
  return (
    <AdminShell title="Admin Dashboard">
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "Total Orders", val: "1,421", trend: "+12%", I: ShoppingBag },
          { label: "Revenue", val: "₹85.5K", trend: "+8%", I: TrendingUp },
          { label: "Vegetables", val: "45", trend: "active", I: Leaf },
          { label: "New Customers", val: "82", trend: "+5%", I: Users },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-border bg-card p-3 shadow-[var(--shadow-soft)]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-muted-foreground">{s.label}</span>
              <s.I className="h-3.5 w-3.5 text-primary" />
            </div>
            <div className="mt-1 text-lg font-extrabold">{s.val}</div>
            <div className="text-[10px] font-semibold text-primary">{s.trend}</div>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold">Daily orders</h3>
          <span className="text-[10px] text-muted-foreground">Last 7 days</span>
        </div>
        <Sparkline />
      </div>

      <div className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
        <h3 className="text-xs font-bold mb-2">Recent Activity Feed</h3>
        <ul className="space-y-2">
          {[
            { icon: "🛒", title: "Sales", body: "Toby R. placed ₹612 order" },
            { icon: "👤", title: "User signup", body: "Riya K. joined" },
            { icon: "📦", title: "User signup", body: "Ali N. joined" },
          ].map((a, i) => (
            <li key={i} className="flex items-center gap-2 text-xs">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary-soft">{a.icon}</span>
              <div className="flex-1"><div className="font-semibold">{a.title}</div><div className="text-muted-foreground text-[11px]">{a.body}</div></div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
        <h3 className="text-xs font-bold mb-2">Quick Actions</h3>
        <div className="grid grid-cols-2 gap-2">
          <Link to="/admin/inventory" className="rounded-xl bg-primary text-primary-foreground py-2.5 text-[11px] font-semibold flex items-center justify-center gap-1"><Plus className="h-3 w-3" /> Vegetable</Link>
          <Link to="/admin/orders" className="rounded-xl border border-border py-2.5 text-[11px] font-semibold flex items-center justify-center gap-1"><Plus className="h-3 w-3" /> New Order</Link>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
        <h3 className="text-xs font-bold mb-2">Latest orders</h3>
        <ul className="divide-y divide-border">
          {orders.slice(0, 4).map((o) => (
            <li key={o.id} className="flex items-center justify-between py-2 text-xs">
              <div><div className="font-bold">{o.id}</div><div className="text-muted-foreground text-[10px]">{o.customer}</div></div>
              <span className="text-[10px] font-semibold text-primary">{o.status}</span>
              <span className="font-extrabold">₹{o.total}</span>
            </li>
          ))}
        </ul>
      </div>
    </AdminShell>
  );
}

function Sparkline() {
  const pts = [20, 35, 28, 50, 42, 70, 60, 85, 78, 92];
  const max = Math.max(...pts);
  const w = 300, h = 70;
  const step = w / (pts.length - 1);
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"} ${i * step} ${h - (p / max) * h}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-2 h-20 w-full">
      <defs>
        <linearGradient id="g" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="oklch(0.62 0.18 148)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="oklch(0.62 0.18 148)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L ${w} ${h} L 0 ${h} Z`} fill="url(#g)" />
      <path d={d} stroke="oklch(0.62 0.18 148)" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
