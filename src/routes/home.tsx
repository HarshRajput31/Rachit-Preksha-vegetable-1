import { createFileRoute, Link } from "@tanstack/react-router";
import { Menu, ChevronRight } from "lucide-react";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { vegetables, orders } from "@/lib/mock-data";

export const Route = createFileRoute("/home")({
  component: HomePage,
  head: () => ({ meta: [{ title: "Home — FreshVeg Connect" }] }),
});

function HomePage() {
  return (
    <MobileShell>
      <StatusBar />
      <header className="flex items-center justify-between px-5 pt-2">
        <button className="rounded-xl border border-border p-2"><Menu className="h-4 w-4" /></button>
        <div className="h-10 w-10 rounded-full bg-primary-soft border-2 border-primary text-primary grid place-items-center text-xs font-bold">SJ</div>
      </header>

      <section className="px-5 pt-3">
        <h1 className="text-2xl font-extrabold leading-tight">Good Morning,<br />Sarah!</h1>
        <p className="mt-1 text-xs text-muted-foreground">Today's harvest just arrived — pick your favorites.</p>
      </section>

      <section className="px-5 mt-5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-bold">Available</h3>
          <Link to="/catalog" className="text-xs font-semibold text-primary inline-flex items-center">View all <ChevronRight className="h-3 w-3" /></Link>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {vegetables.slice(0, 2).map((v) => (
            <Link to="/order" key={v.id} className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
              <div className="text-3xl">{v.emoji}</div>
              <div className="mt-2 text-sm font-bold">{v.name}</div>
              <div className="text-[11px] text-muted-foreground">₹{v.pricePerKg}/kg • {v.stockKg}kg</div>
              <span className="mt-2 inline-block rounded-full chip-leaf px-2 py-0.5 text-[10px] font-semibold">High Stock</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="px-5 mt-6">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-bold">Recent Orders</h3>
          <Link to="/tracking" className="text-xs font-semibold text-primary">Track</Link>
        </div>
        <div className="space-y-2.5">
          {orders.slice(0, 2).map((o) => (
            <Link to="/tracking" key={o.id} className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
              <div>
                <div className="text-sm font-bold">Order {o.id}</div>
                <div className="text-[11px] text-muted-foreground">{o.status} • {o.items} items</div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          ))}
        </div>
      </section>
    </MobileShell>
  );
}
