import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import basket from "@/assets/veggie-basket.png";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { useForgotPassword, useLogin, useRegister } from "@/lib/api/auth";
import { getCurrentRole } from "@/lib/auth";
import { ApiError } from "@/lib/api-client";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({ meta: [{ title: "Sign in — FreshVeg Connect" }] }),
});

type Mode = "login" | "register" | "forgot";

function errorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return fallback;
}

function AuthPage() {
  const nav = useNavigate();
  const [mode, setMode] = useState<Mode>("login");
  const [showPassword, setShowPassword] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  const login = useLogin();
  const register = useRegister();
  const forgot = useForgotPassword();

  const pending = login.isPending || register.isPending || forgot.isPending;

  function redirectAfterAuth() {
    nav({ to: getCurrentRole() === "ADMIN" ? "/admin" : "/home" });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;

    if (mode === "login") {
      login.mutate(
        { email, password },
        {
          onSuccess: () => {
            toast.success("Welcome back!");
            redirectAfterAuth();
          },
          onError: (err) => toast.error(errorMessage(err, "Unable to sign in")),
        },
      );
    } else if (mode === "register") {
      register.mutate(
        { email, password, fullName, phone },
        {
          onSuccess: () => {
            toast.success("Account created!");
            redirectAfterAuth();
          },
          onError: (err) => toast.error(errorMessage(err, "Unable to create account")),
        },
      );
    } else {
      forgot.mutate(
        { email },
        {
          onSuccess: () => {
            toast.success("If that email exists, a reset link is on its way.");
            setMode("login");
          },
          onError: (err) => toast.error(errorMessage(err, "Unable to process request")),
        },
      );
    }
  }

  const heading =
    mode === "login" ? "Welcome Back" : mode === "register" ? "Create Account" : "Reset Password";
  const subtitle =
    mode === "login"
      ? "Fresh produce, one tap away."
      : mode === "register"
        ? "Join FreshVeg in seconds."
        : "We'll email you a reset link.";
  const submitLabel =
    mode === "login" ? "Sign In" : mode === "register" ? "Create Account" : "Send Reset Link";

  return (
    <MobileShell hideNav>
      <StatusBar />
      <div className="flex flex-col items-center px-6 pt-2">
        <img src={basket} alt="" className="h-44 w-44 object-contain" width={400} height={400} />
        <h1 className="text-2xl font-extrabold">{heading}</h1>
        <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>

        <form onSubmit={onSubmit} className="mt-6 w-full space-y-4">
          {mode === "register" && (
            <Field label="Full Name">
              <input
                type="text"
                required
                placeholder="Sarah Jones"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </Field>
          )}

          <Field label="Email">
            <input
              type="email"
              required
              placeholder="email@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </Field>

          {mode !== "forgot" && (
            <Field label="Password">
              <input
                type={showPassword ? "text" : "password"}
                required
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <button type="button" onClick={() => setShowPassword((s) => !s)} aria-label="Toggle password visibility">
                {showPassword ? (
                  <EyeOff className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <Eye className="h-4 w-4 text-muted-foreground" />
                )}
              </button>
            </Field>
          )}

          {mode === "register" && (
            <Field label="Phone">
              <input
                type="tel"
                required
                placeholder="+91 90000-00000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </Field>
          )}

          {mode === "login" && (
            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-foreground/80">
                <input type="checkbox" defaultChecked className="h-3.5 w-3.5 accent-[oklch(var(--primary))]" />
                Remember me
              </label>
              <button type="button" onClick={() => setMode("forgot")} className="font-semibold text-primary">
                Forgot password?
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={pending}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] active:scale-[0.99] disabled:opacity-60"
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitLabel}
          </button>
        </form>

        {mode === "login" && (
          <p className="mt-6 text-xs text-muted-foreground">
            New here?{" "}
            <button type="button" onClick={() => setMode("register")} className="font-semibold text-primary">
              Create account
            </button>
          </p>
        )}
        {mode !== "login" && (
          <p className="mt-6 text-xs text-muted-foreground">
            Already a member?{" "}
            <button type="button" onClick={() => setMode("login")} className="font-semibold text-primary">
              Sign in
            </button>
          </p>
        )}

        <Link to="/" className="mt-3 text-[11px] font-semibold text-muted-foreground">
          Back to home
        </Link>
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
