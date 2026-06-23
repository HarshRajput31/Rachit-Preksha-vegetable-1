import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin-shell";
import { orders } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/orders")({
  component: OrdersAdmin,
  head: () => ({ meta: [{ title: "Order Management — FreshVeg Admin" }] }),
});

function OrdersAdmin() {
  return (
    <AdminShell title="Order Management">
      <div className="flex gap-2 overflow-x-auto pb-2 text-[11px]">
        {["All", "Pending", "Preparing", "Out for Delivery", "Delivered"].map((f, i) => (
          <button key={f} className={cn("shrink-0 rounded-full px-3 py-1.5 font-semibold", i === 0 ? "bg-primary text-primary-foreground" : "border border-border bg-card text-foreground/70")}>{f}</button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <table className="w-full text-[11px]">
          <thead className="bg-secondary/60 text-foreground/70">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">ID</th>
              <th className="text-left font-semibold">Customer</th>
              <th className="text-left font-semibold">Time</th>
              <th className="text-left font-semibold">Total</th>
              <th className="px-2 text-left font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="px-3 py-2.5 font-bold">{o.id}</td>
                <td>{o.customer}</td>
                <td className="text-foreground/70">{o.time}</td>
                <td className="font-semibold">₹{o.total}</td>
                <td className="px-2"><span className="rounded-full chip-leaf px-2 py-0.5 text-[10px] font-semibold">{o.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button className="rounded-xl bg-primary py-2.5 text-[11px] font-semibold text-primary-foreground">Approve selected</button>
        <button className="rounded-xl border border-destructive text-destructive py-2.5 text-[11px] font-semibold">Reject</button>
      </div>

      <h3 className="mt-5 mb-2 text-xs font-bold">POS — Quick Sale</h3>
      <div className="rounded-2xl border border-border bg-card p-3 shadow-[var(--shadow-soft)] space-y-2">
        <div className="flex justify-between text-xs"><span>Tomato × 2kg</span><span className="font-bold">₹56</span></div>
        <div className="flex justify-between text-xs"><span>Onion × 1kg</span><span className="font-bold">₹32</span></div>
        <div className="flex justify-between border-t border-border pt-2 text-sm"><span className="font-bold">Total</span><span className="font-extrabold text-primary">₹88</span></div>
        <button className="w-full rounded-xl bg-primary py-2 text-xs font-semibold text-primary-foreground">Charge cash</button>
      </div>
    </AdminShell>
  );
}
