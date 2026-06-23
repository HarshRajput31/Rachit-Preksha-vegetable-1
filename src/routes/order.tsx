import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Mic, Camera, Type, Minus, Plus, MapPin, Loader2, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { MobileShell, StatusBar } from "@/components/mobile-shell";
import {
  useCart,
  useRemoveCartItem,
  useUpdateCartItem,
} from "@/lib/api/vegetables";
import {
  useCreateCartOrder,
  useCreatePhotoOrder,
  useCreateTextOrder,
  useCreateVoiceOrder,
} from "@/lib/api/orders";
import { useProfile } from "@/lib/api/profile";
import { isAuthenticated } from "@/lib/auth";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/order")({
  component: OrderPage,
  head: () => ({ meta: [{ title: "Place Order — FreshVeg Connect" }] }),
});

function errMsg(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : err instanceof Error ? err.message : fallback;
}

function OrderPage() {
  const nav = useNavigate();
  const authed = isAuthenticated();
  const [mode, setMode] = useState<"text" | "voice" | "photo">("text");
  const [text, setText] = useState("");
  const [voiceFile, setVoiceFile] = useState<File | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const voiceInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const { data: cart, isLoading } = useCart(authed);
  const { data: profile } = useProfile(authed);
  const updateItem = useUpdateCartItem();
  const removeItem = useRemoveCartItem();
  const createCartOrder = useCreateCartOrder();
  const createTextOrder = useCreateTextOrder();
  const createVoiceOrder = useCreateVoiceOrder();
  const createPhotoOrder = useCreatePhotoOrder();

  const items = cart?.items ?? [];
  const total = items.reduce((s, it) => s + it.vegetable.pricePerKg * it.quantityKg, 0);

  function onOrderSuccess() {
    toast.success("Order placed!");
    nav({ to: "/tracking" });
  }

  function setQty(vegetableId: string, quantityKg: number) {
    if (quantityKg <= 0) {
      removeItem.mutate(vegetableId);
    } else {
      updateItem.mutate({ vegetableId, quantityKg });
    }
  }

  function checkoutCart() {
    if (items.length === 0) return;
    createCartOrder.mutate(
      items.map((it) => ({ vegetableId: it.vegetableId, quantityKg: it.quantityKg })),
      { onSuccess: onOrderSuccess, onError: (e) => toast.error(errMsg(e, "Checkout failed")) },
    );
  }

  function submitModality() {
    if (!authed) {
      nav({ to: "/auth" });
      return;
    }
    if (mode === "text") {
      if (!text.trim()) {
        toast.error("Please describe your order");
        return;
      }
      createTextOrder.mutate(text.trim(), {
        onSuccess: onOrderSuccess,
        onError: (e) => toast.error(errMsg(e, "Could not place text order")),
      });
    } else if (mode === "voice") {
      if (!voiceFile) {
        toast.error("Please record or choose a voice note");
        return;
      }
      createVoiceOrder.mutate(voiceFile, {
        onSuccess: onOrderSuccess,
        onError: (e) => toast.error(errMsg(e, "Could not place voice order")),
      });
    } else {
      if (!photoFile) {
        toast.error("Please choose a photo");
        return;
      }
      createPhotoOrder.mutate(photoFile, {
        onSuccess: onOrderSuccess,
        onError: (e) => toast.error(errMsg(e, "Could not place photo order")),
      });
    }
  }

  const modalityPending =
    createTextOrder.isPending || createVoiceOrder.isPending || createPhotoOrder.isPending;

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
          {!authed ? (
            <div className="py-4 text-center text-xs text-muted-foreground">
              <Link to="/auth" className="font-semibold text-primary">Sign in</Link> to build a cart.
            </div>
          ) : isLoading ? (
            <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
          ) : items.length === 0 ? (
            <div className="py-4 text-center text-xs text-muted-foreground">
              Your cart is empty. <Link to="/catalog" className="font-semibold text-primary">Browse the catalog</Link>.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((it) => (
                <div key={it.vegetableId} className="flex items-center gap-3">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary-soft text-xl">{it.vegetable.emoji}</div>
                  <div className="flex-1">
                    <div className="text-sm font-semibold">{it.vegetable.name}</div>
                    <div className="text-[11px] text-muted-foreground">₹{it.vegetable.pricePerKg}/kg</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setQty(it.vegetableId, it.quantityKg - 1)} className="grid h-7 w-7 place-items-center rounded-full border border-border">
                      {it.quantityKg <= 1 ? <Trash2 className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                    </button>
                    <span className="w-5 text-center text-sm font-bold">{it.quantityKg}</span>
                    <button onClick={() => setQty(it.vegetableId, it.quantityKg + 1)} className="grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground"><Plus className="h-3 w-3" /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {items.length > 0 && (
            <>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-sm">
                <span className="text-foreground/70">Order Details · {items.length} items</span>
                <span className="font-extrabold text-primary">₹{total}</span>
              </div>
              <button
                onClick={checkoutCart}
                disabled={createCartOrder.isPending}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-xs font-semibold text-primary-foreground active:scale-[0.99] disabled:opacity-60"
              >
                {createCartOrder.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                Checkout cart (₹{total})
              </button>
            </>
          )}
        </div>

        <div className="mt-4 rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-soft)]">
          <div className="flex items-center gap-2 text-xs font-semibold text-foreground/70">
            <MapPin className="h-3.5 w-3.5 text-primary" /> Delivery Address
          </div>
          <p className="mt-1.5 text-sm">
            {profile ? `${profile.fullName}, ${profile.address ?? "No address on file"}` : "Sign in to set your delivery address"}
          </p>
          <Link to="/profile" className="mt-2 inline-block text-xs font-semibold text-primary">Change address</Link>
        </div>

        <div className="mt-4">
          <div className="text-xs font-semibold text-foreground/70 mb-2">Order another way</div>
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
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder='e.g. "1kg tomato, 500g spinach"'
              className="mt-3 w-full rounded-2xl border border-border bg-card p-3 text-sm shadow-[var(--shadow-soft)] outline-none"
              rows={3}
            />
          )}
          {mode === "voice" && (
            <div className="mt-3 rounded-2xl border border-dashed border-primary bg-primary-soft/40 p-6 text-center">
              <input
                ref={voiceInputRef}
                type="file"
                accept="audio/*"
                capture
                className="hidden"
                onChange={(e) => setVoiceFile(e.target.files?.[0] ?? null)}
              />
              <button
                onClick={() => voiceInputRef.current?.click()}
                className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-[var(--shadow-card)]"
              >
                <Mic className="h-6 w-6" />
              </button>
              <div className="mt-2 text-xs font-semibold">{voiceFile ? voiceFile.name : "Tap to record voice order"}</div>
              <div className="text-[11px] text-muted-foreground">e.g. "1kg tomato, 500g spinach"</div>
            </div>
          )}
          {mode === "photo" && (
            <div className="mt-3 rounded-2xl border border-dashed border-primary bg-primary-soft/40 p-6 text-center">
              <Camera className="mx-auto h-8 w-8 text-primary" />
              <div className="mt-2 text-xs font-semibold">{photoFile ? photoFile.name : "Upload a handwritten list"}</div>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
              />
              <button
                onClick={() => photoInputRef.current?.click()}
                className="mt-2 rounded-full bg-primary px-4 py-1.5 text-[11px] font-semibold text-primary-foreground"
              >
                Choose photo
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-muted-foreground">Cart Total</div>
            <div className="text-xl font-extrabold text-primary">₹{total}</div>
          </div>
          <button
            onClick={submitModality}
            disabled={modalityPending}
            className="flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground shadow-[var(--shadow-soft)] active:scale-[0.99] disabled:opacity-60"
          >
            {modalityPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Confirm Order
          </button>
        </div>
      </section>
    </MobileShell>
  );
}
