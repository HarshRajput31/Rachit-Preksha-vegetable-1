import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye } from "lucide-react";
import basket from "@/assets/veggie-basket.png";
import { MobileShell, StatusBar } from "@/components/mobile-shell";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({ meta: [{ title: "Sign in — FreshVeg Connect" }] }),
});

function AuthPage() {
  const nav = useNavigate();
  return (
    <MobileShell hideNav>
      <StatusBar />
      <div className="flex flex-col items-center px-6 pt-2">
        <img src={basket} alt="" className="h-44 w-44 object-contain" width={400} height={400} />
        <h1 className="text-2xl font-extrabold">Welcome Back</h1>
        <p className="mt-1 text-xs text-muted-foreground">Fresh produce, one tap away.</p>

        <form
          onSubmit={(e) => { e.preventDefault(); nav({ to: "/home" }); }}
          className="mt-6 w-full space-y-4"
        >
          <Field label="Email">
            <input type="email" placeholder="email@example.com" defaultValue="sarah@freshveg.in" className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          </Field>
          <Field label="Password">
            <input type="password" placeholder="Password" defaultValue="••••••••" className="flex-1 bg-transparent text-sm outline-none" />
            <Eye className="h-4 w-4 text-muted-foreground" />
          </Field>

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-2 text-foreground/80">
              <input type="checkbox" defaultChecked className="h-3.5 w-3.5 accent-[oklch(var(--primary))]" />
              Remember me
            </label>
            <Link to="/auth" className="font-semibold text-primary">Forgot password?</Link>
          </div>

          <button type="submit" className="w-full rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] active:scale-[0.99]">
            Primary Green
          </button>
        </form>

        <p className="mt-6 text-xs text-muted-foreground">
          New here? <Link to="/home" className="font-semibold text-primary">Create account</Link>
        </p>
      </div>
    </MobileShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 text-xs font-semibold text-foreground/70">{label}</div>
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
        {children}
      </div>
    </div>
  );
}
