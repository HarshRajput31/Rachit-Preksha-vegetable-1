import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin-shell";
import { Plus, Search } from "lucide-react";
import { vegetables } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/inventory")({
  component: InventoryPage,
  head: () => ({ meta: [{ title: "Inventory — FreshVeg Admin" }] }),
});

function InventoryPage() {
  return (
    <AdminShell title="Vegetable Management">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 items-center gap-2 rounded-xl border border-border bg-card px-3 py-2">
          <Search className="h-3.5 w-3.5 text-muted-foreground" />
          <input placeholder="Search" className="w-full bg-transparent text-xs outline-none" />
        </div>
        <button className="rounded-xl bg-primary px-3 py-2 text-[11px] font-semibold text-primary-foreground flex items-center gap-1"><Plus className="h-3 w-3" /> Add</button>
      </div>

      <div className="mt-3 overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
        <table className="w-full text-[11px]">
          <thead className="bg-secondary/60 text-foreground/70">
            <tr>
              <th className="px-3 py-2 text-left font-semibold">Veg</th>
              <th className="text-left font-semibold">Cat</th>
              <th className="text-left font-semibold">Price</th>
              <th className="text-left font-semibold">Stock</th>
              <th className="px-2 text-left font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {vegetables.map((v) => (
              <tr key={v.id}>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{v.emoji}</span>
                    <span className="font-semibold">{v.name}</span>
                  </div>
                </td>
                <td className="text-foreground/70">{v.category}</td>
                <td className="font-semibold">₹{v.pricePerKg}</td>
                <td className="text-foreground/70">{v.stockKg}kg</td>
                <td className="px-2 py-2.5">
                  <span className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                    v.status === "Active" && "chip-leaf",
                    v.status === "Low Stock" && "bg-warning/15 text-[oklch(0.55_0.16_70)]",
                    v.status === "Out" && "bg-destructive/15 text-destructive",
                  )}>{v.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
