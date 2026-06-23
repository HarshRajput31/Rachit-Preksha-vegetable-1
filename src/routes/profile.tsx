import { createFileRoute, Link } from "@tanstack/react-router";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronLeft, ChevronRight, Loader2, Save } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import { useProfile, useUpdateProfile } from "@/lib/api/profile";
import { useOrders } from "@/lib/api/orders";
import { isAdmin, isAuthenticated } from "@/lib/auth";
import { ApiError } from "@/lib/api-client";
import { orderStatusLabel } from "@/types";

export const Route = createFileRoute("/profile")({
  component: ProfilePage,
  head: () => ({ meta: [{ title: "Profile — FreshVeg Connect" }] }),
});

const profileSchema = z.object({
  fullName: z.string().min(1, "Name is required"),
  phone: z.string().min(1, "Phone is required"),
  altPhone: z.string().optional(),
  address: z.string().optional(),
});

type ProfileForm = z.infer<typeof profileSchema>;

function initials(name: string): string {
  return (
    name
      .split(" ")
      .map((s) => s[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}

function ProfilePage() {
  const authed = isAuthenticated();
  const { data: profile, isLoading, isError } = useProfile(authed);
  const { data: orders } = useOrders({}, authed);
  const updateProfile = useUpdateProfile();

  const form = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    values: {
      fullName: profile?.fullName ?? "",
      phone: profile?.phone ?? "",
      altPhone: profile?.altPhone ?? "",
      address: profile?.address ?? "",
    },
  });

  function onSubmit(values: ProfileForm) {
    updateProfile.mutate(
      {
        fullName: values.fullName,
        phone: values.phone,
        altPhone: values.altPhone || undefined,
        address: values.address || undefined,
      },
      {
        onSuccess: () => toast.success("Profile updated"),
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : "Could not update profile"),
      },
    );
  }

  return (
    <MobileShell>
      <StatusBar />
      <header className="flex items-center justify-between px-5 pt-2">
        <Link to="/home" className="rounded-xl border border-border p-2"><ChevronLeft className="h-4 w-4" /></Link>
        <div className="text-sm font-bold">Customer Profile</div>
        <div className="w-8" />
      </header>

      {!authed ? (
        <div className="px-5 pt-10 text-center">
          <p className="text-sm text-muted-foreground">Sign in to view your profile.</p>
          <Link to="/auth" className="mt-4 inline-block rounded-full bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground">Sign in</Link>
        </div>
      ) : isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : isError || !profile ? (
        <div className="px-5 pt-10 text-center text-sm text-destructive">Could not load your profile.</div>
      ) : (
        <>
          <section className="flex flex-col items-center px-5 pt-4">
            <div className="grid h-20 w-20 place-items-center rounded-full bg-primary text-primary-foreground text-2xl font-extrabold shadow-[var(--shadow-card)]">{initials(profile.fullName)}</div>
            <h2 className="mt-3 text-xl font-extrabold">{profile.fullName}</h2>
            <p className="text-[11px] text-muted-foreground">{profile.email}</p>
          </section>

          <form onSubmit={form.handleSubmit(onSubmit)} className="px-5 mt-5 space-y-3">
            <ProfileField label="Full Name" error={form.formState.errors.fullName?.message}>
              <input {...form.register("fullName")} className="w-full bg-transparent text-sm font-semibold outline-none" />
            </ProfileField>
            <div className="grid grid-cols-2 gap-3">
              <ProfileField label="Phone" error={form.formState.errors.phone?.message}>
                <input {...form.register("phone")} className="w-full bg-transparent text-sm font-semibold outline-none" placeholder="+91 …" />
              </ProfileField>
              <ProfileField label="Alt Phone">
                <input {...form.register("altPhone")} className="w-full bg-transparent text-sm font-semibold outline-none" placeholder="Optional" />
              </ProfileField>
            </div>
            <ProfileField label="Address">
              <input {...form.register("address")} className="w-full bg-transparent text-sm font-semibold outline-none" placeholder="Delivery address" />
            </ProfileField>
            <button
              type="submit"
              disabled={updateProfile.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] active:scale-[0.99] disabled:opacity-60"
            >
              {updateProfile.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save changes
            </button>
          </form>

          <section className="px-5 mt-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold">Order history (last 5)</h3>
              <Link to="/tracking" className="text-[11px] font-semibold text-primary">View all</Link>
            </div>
            {!orders || orders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card px-4 py-6 text-center text-xs text-muted-foreground">No orders yet.</div>
            ) : (
              <div className="space-y-2.5">
                {orders.slice(0, 5).map((o) => (
                  <Link to="/tracking" key={o.id} className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 shadow-[var(--shadow-soft)]">
                    <div className="flex items-center gap-3">
                      <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary-soft text-base">📦</div>
                      <div>
                        <div className="text-sm font-bold">Order #{o.id.slice(-6)}</div>
                        <div className="text-[11px] text-muted-foreground">{orderStatusLabel(o.status)} · ₹{o.total}</div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </Link>
                ))}
              </div>
            )}
          </section>

          {isAdmin() && (
            <section className="px-5 mt-5">
              <Link to="/admin" className="mt-2 mb-2 block text-center text-xs font-semibold text-primary">Switch to Admin Dashboard →</Link>
            </section>
          )}
        </>
      )}
    </MobileShell>
  );
}

function ProfileField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
      <div className="text-[10px] text-muted-foreground">{label}</div>
      <div className="mt-1">{children}</div>
      {error && <div className="mt-1 text-[10px] font-semibold text-destructive">{error}</div>}
    </div>
  );
}
