import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Mic, Camera, Type, Minus, Plus, MapPin } from "lucide-react";
import { useState } from "react";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { vegetables } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/order")({
  component: OrderPage,
  head: () => ({ meta: [{ title: "Place Order — FreshVeg Connect" }] }),
});

function OrderPage() {
  const nav = useNavigate();
  const [mode, setMode] = useState<"text" | "voice" | "photo">("text");
  const cart = [vegetables[0], vegetables[2], vegetables[3]];
  const [qty, setQty] = useState<Record<string, number>>({ v1: 2, v3: 1, v4: 1 });
  const total = cart.reduce((s, v) => s + v.pricePerKg * (qty[v.id] ?? 1), 0);

  return (
    <MobileShell>
      <StatusBar />
      <header className="flex items-center justify-between px-5 pt-2">
        <Link to="/catalog" className="rounded-xl border border-border p-2"><ChevronLeft className="h-4 w-4" /></Link>
        <div className="text-sm font-bold">Place Order</div>
        <div className="w-8" />
      </header>

      <section className="px-5 mt-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
          <div className="text-xs font-semibold text-foreground/70 mb-3">Order Summary</div>
          <div className="space-y-3">
            {cart.map((v) => (
              <div key={v.id} className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary-soft text-xl">{v.emoji}</div>
                <div className="flex-1">
                  <div className="text-sm font-semibold">{v.name}</div>
                  <div className="text-[11px] text-muted-foreground">₹{v.pricePerKg}/kg</div>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => setQty((q) => ({ ...q, [v.id]: Math.max(1, (q[v.id] ?? 1) - 1) }))} className="grid h-7 w-7 place-items-center rounded-full border border-border"><Minus className="h-3 w-3" /></button>
                  <span className="w-5 text-center text-sm font-bold">{qty[v.id] ?? 1}</span>
                  <button onClick={() => setQty((q) => ({ ...q, [v.id]: (q[v.id] ?? 1) + 1 }))} className="grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground"><Plus className="h-3 w-3" /></button>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-sm">
            <span className="text-foreground/70">Order Details · {cart.length} items</span>
            <span className="font-extrabold text-primary">₹{total}</span>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground/70">
            <MapPin className="h-3.5 w-3.5 text-primary" /> Delivery Address
          </div>
          <p className="mt-1.5 text-sm">Sarah J., 197 Sect Main Soc., OR 23243</p>
          <button className="mt-2 text-xs font-semibold text-primary">Change address</button>
        </div>

        <div className="mt-4">
          <div className="text-xs font-semibold text-foreground/70 mb-2">Order options</div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "text" as const, Icon: Type, label: "Text" },
              { id: "voice" as const, Icon: Mic, label: "Voice Note" },
              { id: "photo" as const, Icon: Camera, label: "Photo Upload" },
            ].map(({ id, Icon, label }) => (
              <button
                key={id}
                onClick={() => setMode(id)}
                className={cn(
                  "rounded-2xl border p-3 text-center transition",
                  mode === id ? "border-primary bg-primary-soft" : "border-border bg-card"
                )}
              >
                <Icon className={cn("mx-auto h-5 w-5", mode === id ? "text-primary" : "text-muted-foreground")} />
                <div className="mt-1.5 text-[11px] font-semibold">{label}</div>
              </button>
            ))}
          </div>

          {mode === "text" && (
            <textarea placeholder="Any special instructions?" className="mt-3 w-full rounded-2xl border border-border bg-card p-3 text-sm shadow-[var(--shadow-soft)] outline-none" rows={3} />
          )}
          {mode === "voice" && (
            <div className="mt-3 rounded-2xl border border-dashed border-primary bg-primary-soft/40 p-6 text-center">
              <button className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-[var(--shadow-card)]">
                <Mic className="h-6 w-6" />
              </button>
              <div className="mt-2 text-xs font-semibold">Tap to record voice order</div>
              <div className="text-[11px] text-muted-foreground">e.g. "1kg tomato, 500g spinach"</div>
            </div>
          )}
          {mode === "photo" && (
            <div className="mt-3 rounded-2xl border border-dashed border-primary bg-primary-soft/40 p-6 text-center">
              <Camera className="mx-auto h-8 w-8 text-primary" />
              <div className="mt-2 text-xs font-semibold">Upload a handwritten list</div>
              <button className="mt-2 rounded-full bg-primary px-4 py-1.5 text-[11px] font-semibold text-primary-foreground">Choose photo</button>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-muted-foreground">Total</div>
            <div className="text-xl font-extrabold text-primary">₹{total}</div>
          </div>
          <button
            onClick={() => nav({ to: "/tracking" })}
            className="rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] active:scale-[0.99]"
          >
            Confirm Order
          </button>
        </div>
      </section>
    </MobileShell>
  );
}
