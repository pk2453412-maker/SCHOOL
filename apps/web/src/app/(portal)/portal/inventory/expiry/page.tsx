import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { listExpiringInventoryBatches } from "@/server/operations/inventory.service";

export const dynamic = "force-dynamic";

export default async function InventoryExpiryPage() {
  const batches = await listExpiringInventoryBatches({ days: 30, limit: 100 });
  return <main className="space-y-6 p-4 md:p-6">
    <header><p className="text-sm text-muted-foreground">Inventory reports</p><h1 className="text-2xl font-semibold">Expiring batches</h1><p className="mt-1 text-sm text-muted-foreground">Tracked stock expiring in the next 30 days, limited to records available in your authorized branches.</p></header>
    <Card><CardHeader><CardTitle>{batches.length} batches</CardTitle></CardHeader><CardContent>
      {batches.length === 0 ? <p className="text-sm text-muted-foreground">No tracked batches expire in this period.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b"><th className="p-2">Item</th><th className="p-2">Warehouse</th><th className="p-2">Batch</th><th className="p-2">Expires</th><th className="p-2">On hand</th></tr></thead><tbody>{batches.map((batch) => <tr key={batch.batchId} className="border-b"><td className="p-2">{batch.item ? `${batch.item.sku} · ${batch.item.name}` : "Item unavailable"}</td><td className="p-2">{batch.warehouse?.name ?? "Warehouse unavailable"}</td><td className="p-2">{batch.batchNumber}</td><td className="p-2">{batch.expiresAt}</td><td className="p-2">{batch.onHand} {batch.item?.unitCode}</td></tr>)}</tbody></table></div>}
    </CardContent></Card>
  </main>;
}
