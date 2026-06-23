import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Search, ShoppingCart, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { useAddToCart, useCart, useVegetables } from "@/lib/api/vegetables";
import { isAuthenticated } from "@/lib/auth";
import { ApiError } from "@/lib/api-client";
import type { Category } from "@/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/catalog")({
  component: CatalogPage,
  head: () => ({ meta: [{ title: "Vegetable Catalog — FreshVeg Connect" }] }),
});

const PAGE_SIZE = 8;

const cats: { label: string; value: Category | "All"; chip: string }[] = [
  { label: "All", value: "All", chip: "bg-primary text-primary-foreground" },
  { label: "Leafy", value: "LEAFY", chip: "chip-leaf" },
  { label: "Root", value: "ROOT", chip: "chip-root" },
  { label: "Fruits", value: "FRUITS", chip: "chip-fruit" },
  { label: "Herbs", value: "HERBS", chip: "chip-leaf" },
];

function CatalogPage() {
  const nav = useNavigate();
  const authed = isAuthenticated();
  const [active, setActive] = useState<Category | "All">("All");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError } = useVegetables({
    search: search || undefined,
    category: active === "All" ? undefined : active,
    page,
    pageSize: PAGE_SIZE,
  });
  const { data: cart } = useCart(authed);
  const addToCart = useAddToCart();

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const cartCount = cart?.items.length ?? 0;

  function handleAdd(vegetableId: string, name: string) {
    if (!authed) {
      nav({ to: "/auth" });
      return;
    }
    addToCart.mutate(
      { vegetableId, quantityKg: 1 },
      {
        onSuccess: () => toast.success(`${name} added to cart`),
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Could not add to cart"),
      },
    );
  }

  return (
    <MobileShell>
      <StatusBar />
      <header className="flex items-center justify-between px-5 pt-2">
        <Link to="/home" className="rounded-xl border border-border p-2"><ChevronLeft className="h-4 w-4" /></Link>
        <div className="text-sm font-bold">Vegetable Catalog</div>
        <Link to="/order" className="rounded-xl border border-border p-2 relative">
          <ShoppingCart className="h-4 w-4" />
          {cartCount > 0 && (
            <span className="absolute -top-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-tomato text-[9px] font-bold text-white">{cartCount}</span>
          )}
        </Link>
      </header>

      <div className="px-5 mt-4">
        <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
          <Search className="h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search vegetables..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </div>

        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {cats.map((c) => (
            <button
              key={c.value}
              onClick={() => {
                setActive(c.value);
                setPage(1);
              }}
              className={cn(
                "shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition",
                active === c.value ? c.chip : "bg-card border border-border text-foreground/70"
              )}
            >
              {c.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : isError ? (
          <div className="py-16 text-center text-sm text-destructive">Could not load the catalog.</div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">No vegetables match your search.</div>
        ) : (
          <>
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
                  <button
                    onClick={() => handleAdd(v.id, v.name)}
                    disabled={v.status === "Out" || addToCart.isPending}
                    className={cn(
                      "mt-3 block w-full rounded-full py-2 text-center text-xs font-semibold",
                      v.status === "Out"
                        ? "bg-muted text-muted-foreground pointer-events-none"
                        : "bg-primary text-primary-foreground active:scale-[0.99] disabled:opacity-60"
                    )}
                  >
                    {v.status === "Out" ? "Sold out" : "Add to Cart"}
                  </button>
                </div>
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between pb-6">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <span className="text-[11px] text-muted-foreground">Page {page} of {totalPages}</span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold disabled:opacity-40"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </MobileShell>
  );
}
