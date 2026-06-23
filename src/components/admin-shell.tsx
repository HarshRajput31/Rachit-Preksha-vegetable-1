import { Link, useRouterState } from "@tanstack/react-router";
import { LayoutDashboard, Boxes, ClipboardList, Users, Settings, Search } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const items = [
  { to: "/admin", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/admin/inventory", icon: Boxes, label: "Inventory" },
  { to: "/admin/orders", icon: ClipboardList, label: "Orders" },
  { to: "/admin/customers", icon: Users, label: "Customers" },
] as const;

export function AdminShell({ title, children }: { title: string; children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="min-h-screen bg-secondary/40">
      <div className="mx-auto flex w-full max-w-md min-h-screen">
        <aside className="w-14 shrink-0 border-r border-border bg-card flex flex-col items-center py-4 gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground text-sm font-extrabold mb-2">🌱</div>
          {items.map(({ to, icon: I, label }) => {
            const active = path === to;
            return (
              <Link key={to} to={to} aria-label={label} className={cn("grid h-10 w-10 place-items-center rounded-xl transition", active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary")}>
                <I className="h-4 w-4" />
              </Link>
            );
          })}
          <div className="mt-auto">
            <button className="grid h-10 w-10 place-items-center rounded-xl text-muted-foreground"><Settings className="h-4 w-4" /></button>
          </div>
        </aside>

        <main className="flex-1 min-w-0">
          <header className="flex items-center justify-between border-b border-border bg-card px-4 py-3">
            <h1 className="text-sm font-extrabold tracking-tight">{title}</h1>
            <div className="flex items-center gap-2">
              <button className="grid h-8 w-8 place-items-center rounded-lg border border-border"><Search className="h-3.5 w-3.5" /></button>
              <div className="h-8 w-8 rounded-full bg-primary text-primary-foreground grid place-items-center text-[10px] font-bold">AD</div>
            </div>
          </header>
          <div className="p-4">{children}</div>
        </main>
      </div>
    </div>
  );
}
