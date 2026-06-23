import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, ShoppingCart, ChevronLeft } from "lucide-react";
import { useState } from "react";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { vegetables, type Category } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/catalog")({
  component: CatalogPage,
  head: () => ({ meta: [{ title: "Vegetable Catalog — FreshVeg Connect" }] }),
});

const cats: { label: Category | "All"; chip: string }[] = [
  { label: "All", chip: "bg-primary text-primary-foreground" },
  { label: "Leafy", chip: "chip-leaf" },
  { label: "Root", chip: "chip-root" },
  { label: "Fruits", chip: "chip-fruit" },
];

function CatalogPage() {
  const [active, setActive] = useState<Category | "All">("All");
  const items = active === "All" ? vegetables : vegetables.filter((v) => v.category === active);

  return (
    <MobileShell>
      <StatusBar />
      <header className="flex items-center justify-between px-5 pt-2">
        <Link to="/home" className="rounded-xl border border-border p-2"><ChevronLeft className="h-4 w-4" /></Link>
        <div className="text-sm font-bold">Vegetable Catalog</div>
        <Link to="/order" className="rounded-xl border border-border p-2 relative">
          <ShoppingCart className="h-4 w-4" />
          <span className="absolute -top-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-tomato text-[9px] font-bold text-white">3</span>
        </Link>
      </header>

      <div className="px-5 mt-4">
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input placeholder="Search vegetables..." className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
        </div>

        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {cats.map((c) => (
            <button
              key={c.label}
              onClick={() => setActive(c.label)}
              className={cn(
                "shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition",
                active === c.label ? c.chip : "bg-card border border-border text-foreground/70"
              )}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 pb-4">
          {items.map((v) => (
            <div key={v.id} className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
              <div className="flex items-start justify-between">
                <span className="text-3xl">{v.emoji}</span>
                {v.status === "Low Stock" && <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold text-[oklch(0.55_0.16_70)]">Low</span>}
                {v.status === "Out" && <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive">Out</span>}
              </div>
              <div className="mt-2 text-sm font-bold">{v.name}</div>
              <div className="text-[11px] text-muted-foreground">₹{v.pricePerKg}/kg</div>
              <Link
                to="/order"
                className={cn(
                  "mt-3 block rounded-full py-2 text-center text-xs font-semibold",
                  v.status === "Out" ? "bg-muted text-muted-foreground pointer-events-none" : "bg-primary text-primary-foreground active:scale-[0.99]"
                )}
              >
                {v.status === "Out" ? "Sold out" : "Add to Cart"}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </MobileShell>
  );
}
