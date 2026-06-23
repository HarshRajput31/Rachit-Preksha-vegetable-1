import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, Check } from "lucide-react";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { trackingSteps } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/tracking")({
  component: TrackingPage,
  head: () => ({ meta: [{ title: "Order Tracking — FreshVeg Connect" }] }),
});

function TrackingPage() {
  return (
    <MobileShell>
      <StatusBar />
      <header className="flex items-center justify-between px-5 pt-2">
        <Link to="/home" className="rounded-xl border border-border p-2"><ChevronLeft className="h-4 w-4" /></Link>
        <div className="text-sm font-bold">Order Tracking</div>
        <div className="w-8" />
      </header>

      <div className="px-5 mt-4">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-muted-foreground">Order</div>
              <div className="text-base font-extrabold">#3421</div>
            </div>
            <span className="rounded-full chip-leaf px-3 py-1 text-[11px] font-semibold">Preparing</span>
          </div>
          <div className="mt-3 text-[11px] text-muted-foreground">Estimated arrival</div>
          <div className="text-sm font-bold">Today, 2:00 PM</div>
        </div>

        <h3 className="mt-6 mb-3 text-sm font-bold">Amazon-style timeline</h3>
        <ol className="relative pl-6">
          <span className="absolute left-[10px] top-1 bottom-1 w-px bg-border" />
          {trackingSteps.map((s, i) => (
            <li key={i} className="relative mb-5 last:mb-0">
              <span
                className={cn(
                  "absolute -left-6 mt-0.5 grid h-5 w-5 place-items-center rounded-full border-2",
                  s.done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"
                )}
              >
                {s.done && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
              <div className={cn("text-sm font-semibold", s.active && "text-primary")}>{s.label}</div>
              <div className="text-[11px] text-muted-foreground">{s.time}</div>
            </li>
          ))}
        </ol>
      </div>
    </MobileShell>
  );
}
