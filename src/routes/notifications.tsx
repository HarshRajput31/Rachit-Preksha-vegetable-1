import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { useMarkAllRead, useMarkRead, useNotifications } from "@/lib/api/notifications";
import { isAuthenticated } from "@/lib/auth";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/notifications")({
  component: NotificationPage,
  head: () => ({ meta: [{ title: "Notifications — FreshVeg Connect" }] }),
});

function errMsg(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : err instanceof Error ? err.message : fallback;
}

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diffMs = Date.now() - then;
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

/** Picks a representative emoji for a notification based on its backend type. */
function iconFor(type: string): string {
  const t = type.toUpperCase();
  if (t.includes("DELIVER")) return "🚚";
  if (t.includes("STOCK")) return "🥬";
  if (t.includes("ORDER")) return "📦";
  if (t.includes("PROMO") || t.includes("OFFER") || t.includes("DISCOUNT")) return "💸";
  return "🔔";
}

function NotificationPage() {
  const authed = isAuthenticated();
  const { data: notifications, isLoading, isError } = useNotifications(authed);
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  const items = notifications ?? [];
  const hasUnread = items.some((n) => !n.read);

  function onMarkAll() {
    markAllRead.mutate(undefined, {
      onError: (err) => toast.error(errMsg(err, "Could not mark all read")),
    });
  }

  function onMarkOne(id: string, read: boolean) {
    if (read || markRead.isPending) return;
    markRead.mutate(id, {
      onError: (err) => toast.error(errMsg(err, "Could not mark read")),
    });
  }

  return (
    <MobileShell>
      <StatusBar />
      <header className="flex items-center justify-between px-5 pt-2">
        <Link to="/home" className="rounded-xl border border-border p-2"><ChevronLeft className="h-4 w-4" /></Link>
        <div className="text-sm font-bold">Notification Center</div>
        <button
          onClick={onMarkAll}
          disabled={!hasUnread || markAllRead.isPending}
          className="text-[11px] font-semibold text-primary disabled:opacity-40"
        >
          Mark all read
        </button>
      </header>

      <div className="px-5 mt-3">
        <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">Real-time updates</div>
        {!authed ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-muted-foreground">
            <Link to="/auth" className="font-semibold text-primary">Sign in</Link> to see your notifications.
          </div>
        ) : isLoading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : isError ? (
          <div className="py-16 text-center text-sm text-destructive">Could not load notifications.</div>
        ) : items.length === 0 ? (
          <div className="py-16 text-center text-sm text-muted-foreground">You're all caught up.</div>
        ) : (
          <div className="space-y-2.5">
            {items.map((n) => (
              <button
                key={n.id}
                onClick={() => onMarkOne(n.id, n.read)}
                className={cn(
                  "flex w-full gap-3 rounded-2xl border border-border bg-card p-4 text-left shadow-[var(--shadow-soft)]",
                  !n.read && "ring-1 ring-primary/30"
                )}
              >
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-lg">{iconFor(n.type)}</div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <div className="text-sm font-bold">{n.title}</div>
                    <div className="text-[10px] text-muted-foreground">{relativeTime(n.createdAt)}</div>
                  </div>
                  <div className="text-xs text-muted-foreground">{n.body}</div>
                </div>
                {!n.read && <span className="mt-2 h-2 w-2 rounded-full bg-primary" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </MobileShell>
  );
}
