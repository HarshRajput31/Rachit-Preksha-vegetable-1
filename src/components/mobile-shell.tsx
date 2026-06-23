import { Link, useRouterState } from "@tanstack/react-router";
import { Home, ShoppingBag, ListChecks, Bell, User } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tabs = [
  { to: "/home", icon: Home, label: "Home" },
  { to: "/catalog", icon: ShoppingBag, label: "Shop" },
  { to: "/tracking", icon: ListChecks, label: "Orders" },
  { to: "/notifications", icon: Bell, label: "Alerts" },
  { to: "/profile", icon: User, label: "Profile" },
] as const;

export function MobileShell({ children, hideNav = false }: { children: ReactNode; hideNav?: boolean }) {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto w-full max-w-md min-h-screen bg-background relative pb-24">
        {children}
        {!hideNav && <BottomNav />}
      </div>
    </div>
  );
}

function BottomNav() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-40">
      <div className="mx-3 mb-3 rounded-2xl border border-border bg-card/95 backdrop-blur-md shadow-[var(--shadow-card)]">
        <ul className="grid grid-cols-5 px-2 py-2">
          {tabs.map(({ to, icon: Icon, label }) => {
            const active = path === to || (to === "/catalog" && path.startsWith("/order"));
            return (
              <li key={to}>
                <Link
                  to={to}
                  className={cn(
                    "flex flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] font-medium transition-colors",
                    active ? "text-primary" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl transition-colors", active && "bg-primary text-primary-foreground shadow-[var(--shadow-soft)]")}>
                    <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
                  </span>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

export function StatusBar({ title, right }: { title?: string; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-5 pt-4 pb-2 text-[11px] font-semibold text-foreground/70">
      <span>9:41</span>
      {title && <span className="text-foreground font-bold tracking-tight text-sm">{title}</span>}
      <span className="flex items-center gap-1">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-foreground/70" />
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-foreground/70" />
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-foreground/70" />
        <span className="ml-1">100%</span>
      </span>
    </div>
  );
}
