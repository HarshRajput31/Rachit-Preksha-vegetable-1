import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, Sprout, Leaf, Truck, Loader2 } from "lucide-react";
import hero from "@/assets/hero-veggies.jpg";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { useVegetables } from "@/lib/api/vegetables";
import { freshnessLabel } from "@/types";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({ meta: [{ title: "FreshVeg Connect — Farm to Table" }] }),
});

function Landing() {
  const { data, isLoading } = useVegetables({ page: 1, pageSize: 4 });
  const featured = data?.items ?? [];

  return (
    <MobileShell hideNav>
      <StatusBar />
      <section className="px-5">
        <div className="relative overflow-hidden rounded-3xl shadow-[var(--shadow-card)]">
          <img src={hero} alt="Fresh vegetables" className="h-[360px] w-full object-cover" width={1024} height={1024} />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur px-3 py-1 text-[11px] font-semibold">
              <Sprout className="h-3 w-3" /> Daily harvest
            </span>
            <h1 className="mt-3 text-4xl font-extrabold leading-[1.05] tracking-tight">
              Fresh Greens,<br />Farm to Table.
            </h1>
            <p className="mt-2 text-sm text-white/85">Order in seconds with voice or photo. Delivered same day.</p>
            <Link to="/auth" className="mt-5 inline-flex items-center justify-center rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] active:scale-[0.98] transition">
              Start Shopping
            </Link>
          </div>
        </div>

        <Link to="/catalog" className="mt-4 flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
          <Search className="h-4 w-4 text-muted-foreground" />
          <span className="flex-1 text-sm text-muted-foreground">Search for tomato, spinach...</span>
        </Link>

        <h3 className="mt-6 mb-3 text-sm font-bold">Daily price feed</h3>
        {isLoading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : featured.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted-foreground">No vegetables available yet.</div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {featured.map((v) => (
              <Link key={v.id} to="/catalog" className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{v.emoji}</span>
                  <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary">{freshnessLabel(v.freshness)}</span>
                </div>
                <div className="mt-2 text-sm font-bold">{v.name}</div>
                <div className="text-xs text-muted-foreground">{v.stockKg}kg</div>
                <div className="mt-1 text-[15px] font-extrabold text-primary">₹{v.pricePerKg}/kg</div>
              </Link>
            ))}
          </div>
        )}

        <h3 className="mt-7 mb-3 text-sm font-bold">How it works</h3>
        <div className="grid grid-cols-3 gap-3 mb-8">
          {[
            { n: 1, icon: Leaf, label: "Pick fresh" },
            { n: 2, icon: Sprout, label: "Tap to order" },
            { n: 3, icon: Truck, label: "Same-day" },
          ].map(({ n, icon: I, label }) => (
            <div key={n} className="rounded-2xl border border-border bg-card p-3 text-center shadow-[var(--shadow-soft)]">
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">{n}</div>
              <I className="mx-auto mt-2 h-4 w-4 text-primary" />
              <div className="mt-1 text-[11px] font-medium">{label}</div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between text-xs text-muted-foreground pb-6">
          <Link to="/admin" className="font-semibold text-primary">Admin view →</Link>
          <Link to="/auth" className="font-semibold">Already a member? Sign in</Link>
        </div>
      </section>
    </MobileShell>
  );
}
