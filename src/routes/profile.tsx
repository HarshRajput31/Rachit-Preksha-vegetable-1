import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Phone, MapPin, Clock } from "lucide-react";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { orders } from "@/lib/mock-data";

export const Route = createFileRoute("/profile")({
  component: ProfilePage,
  head: () => ({ meta: [{ title: "Profile — FreshVeg Connect" }] }),
});

function ProfilePage() {
  return (
    <MobileShell>
      <StatusBar />
      <header className="flex items-center justify-between px-5 pt-2">
        <Link to="/home" className="rounded-xl border border-border p-2"><ChevronLeft className="h-4 w-4" /></Link>
        <div className="text-sm font-bold">Customer Profile</div>
        <div className="w-8" />
      </header>

      <section className="flex flex-col items-center px-5 pt-4">
        <div className="grid h-20 w-20 place-items-center rounded-full bg-primary text-primary-foreground text-2xl font-extrabold shadow-[var(--shadow-card)]">SJ</div>
        <h2 className="mt-3 text-xl font-extrabold">Sarah J.</h2>
        <p className="text-[11px] text-muted-foreground">Contact Keen info</p>
      </section>

      <section className="px-5 mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
          <Phone className="h-4 w-4 text-primary" />
          <div className="mt-2 text-[10px] text-muted-foreground">Phone</div>
          <div className="text-sm font-semibold">+91 97082-4579</div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
          <MapPin className="h-4 w-4 text-primary" />
          <div className="mt-2 text-[10px] text-muted-foreground">Address</div>
          <div className="text-sm font-semibold leading-tight">253 Vlaros St 5,<br />531945 552</div>
        </div>
      </section>

      <section className="px-5 mt-5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-bold">Order history (last 5)</h3>
          <Link to="/tracking" className="text-[11px] font-semibold text-primary">View all</Link>
        </div>
        <div className="space-y-2.5">
          {orders.slice(0, 3).map((o) => (
            <div key={o.id} className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
              <div className="flex items-center gap-3">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary-soft text-base">📦</div>
                <div>
                  <div className="text-sm font-bold">Order {o.id}</div>
                  <div className="text-[11px] text-muted-foreground">{o.status} · ₹{o.total}</div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </div>
          ))}
        </div>
      </section>

      <section className="px-5 mt-5">
        <h3 className="mb-2 text-sm font-bold">Activity Timeline</h3>
        <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)] space-y-3">
          {[
            { time: "2:00 PM", text: "Delivered Order #3419" },
            { time: "10:23 AM", text: "Placed Order #3421" },
            { time: "Yesterday", text: "Reviewed Tomatoes ⭐⭐⭐⭐⭐" },
          ].map((a, i) => (
            <div key={i} className="flex items-center gap-3">
              <Clock className="h-3.5 w-3.5 text-primary" />
              <div className="text-xs"><span className="font-semibold">{a.time}</span> <span className="text-muted-foreground">— {a.text}</span></div>
            </div>
          ))}
        </div>

        <Link to="/admin" className="mt-6 mb-2 block text-center text-xs font-semibold text-primary">Switch to Admin Dashboard →</Link>
      </section>
    </MobileShell>
  );
}
