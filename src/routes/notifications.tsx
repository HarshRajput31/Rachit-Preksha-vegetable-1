import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { notifications } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/notifications")({
  component: NotificationPage,
  head: () => ({ meta: [{ title: "Notifications — FreshVeg Connect" }] }),
});

function NotificationPage() {
  return (
    <MobileShell>
      <StatusBar />
      <header className="flex items-center justify-between px-5 pt-2">
        <Link to="/home" className="rounded-xl border border-border p-2"><ChevronLeft className="h-4 w-4" /></Link>
        <div className="text-sm font-bold">Notification Center</div>
        <button className="text-[11px] font-semibold text-primary">Mark all read</button>
      </header>

      <div className="px-5 mt-3">
        <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">Real-time updates</div>
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div key={n.id} className={cn("flex gap-3 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]", n.unread && "ring-1 ring-primary/30")}>
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-lg">{n.icon}</div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold">{n.title}</div>
                  <div className="text-[10px] text-muted-foreground">{n.time}</div>
                </div>
                <div className="text-xs text-muted-foreground">{n.body}</div>
              </div>
              {n.unread && <span className="mt-2 h-2 w-2 rounded-full bg-primary" />}
            </div>
          ))}
        </div>
      </div>
    </MobileShell>
  );
}
