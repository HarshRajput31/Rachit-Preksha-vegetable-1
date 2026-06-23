import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin-shell";
import { orders } from "@/lib/mock-data";

export const Route = createFileRoute("/admin/customers")({
  component: CustomersAdmin,
  head: () => ({ meta: [{ title: "Customers — FreshVeg Admin" }] }),
});

function CustomersAdmin() {
  const customers = Array.from(new Map(orders.map((o) => [o.customer, o])).values());
  return (
    <AdminShell title="Customer & Notifications">
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <table className="w-full text-[11px]">
          <thead className="bg-secondary/60 text-foreground/70">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">Customer</th>
              <th className="text-left font-semibold">Last Order</th>
              <th className="text-left font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {customers.map((c) => (
              <tr key={c.customer}>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <div className="grid h-7 w-7 place-items-center rounded-full bg-primary-soft text-[10px] font-bold text-primary">{c.customer.split(" ").map(s => s[0]).join("")}</div>
                    <span className="font-semibold">{c.customer}</span>
                  </div>
                </td>
                <td>{c.id}</td>
                <td><span className="rounded-full chip-leaf px-2 py-0.5 text-[10px] font-semibold">Active</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="mt-5 mb-2 text-xs font-bold">Notification Center</h3>
      <div className="rounded-2xl border border-border bg-card p-3 shadow-[var(--shadow-soft)] space-y-2 text-xs">
        {[
          "Order #3422 awaiting approval",
          "Low stock: Spinach (80kg)",
          "Spinach back in stock alert sent (124 customers)",
          "Daily revenue report generated",
        ].map((t, i) => (
          <div key={i} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-primary" />
            <span>{t}</span>
          </div>
        ))}
      </div>
    </AdminShell>
  );
}
