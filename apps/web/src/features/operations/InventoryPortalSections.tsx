"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, DataTable, InlineAlert, Input } from "@arclivo/ui";
import { InventoryManagerExtras } from "./InventoryManagerExtras";

type Item = { id: string; sku: string; name: string; unitCode: string; trackingType: string; batchTracked: boolean; reorderLevel: string; status: string };
type Warehouse = { id: string; code: string; name: string; branchId: string | null; responsibleEmployeeId: string | null };
type Balance = { id: string; itemId: string; warehouseId: string; batchId: string | null; quantity: string; quantityMilli: string };
type Movement = { id: string; itemId: string; warehouseId: string; movementType: string; quantity: string; unitCode: string; occurredAt: string; sourceType: string; sourceId: string };
type Transfer = { id: string; itemId: string; sourceWarehouseId: string; destinationWarehouseId: string; quantity: string; status: string; reason: string; requestedByUserId: string };
type IssueLine = { id: string; itemId: string; batchId: string | null; requestedQuantity: string; approvedQuantity: string | null; issuedQuantity: string };
type IssueRequest = { id: string; departmentName: string; reason: string; status: string; lines: IssueLine[] };
type StocktakeLine = { id: string; itemId: string; batchKey: string; systemQuantity: string; countedQuantity: string | null };
type Stocktake = { id: string; reference: string; warehouseId: string; status: string; items: StocktakeLine[] };
type InventorySection = "overview" | "items" | "warehouses" | "stock" | "transfers" | "issues" | "stocktakes";
type ApiResult = { data?: Record<string, unknown>; error?: { message?: string } };

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, { method, headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const result = (await response.json()) as ApiResult;
  if (!response.ok) throw new Error(result.error?.message ?? "Inventory request failed.");
  return result.data as T;
}

function key() { return crypto.randomUUID(); }

export function InventoryPortalView({ section }: { section: InventorySection }) {
  const [items, setItems] = useState<Item[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [issueRequests, setIssueRequests] = useState<IssueRequest[]>([]);
  const [stocktakes, setStocktakes] = useState<Stocktake[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const [itemData, warehouseData, balanceData, movementData, transferData, issueData, stocktakeData] = await Promise.all([
        api<{ items: Item[] }>("/api/v1/school/inventory/items?limit=100"),
        api<{ warehouses: Warehouse[] }>("/api/v1/school/inventory/warehouses?limit=100"),
        api<{ balances: Balance[] }>("/api/v1/school/inventory/balances?limit=200"),
        api<{ movements: Movement[] }>("/api/v1/school/inventory/movements?limit=100"),
        api<{ transfers: Transfer[] }>("/api/v1/school/inventory/transfers?limit=100"),
        api<{ requests: IssueRequest[] }>("/api/v1/school/inventory/issue-requests?limit=100"),
        api<{ stocktakes: Stocktake[] }>("/api/v1/school/inventory/stocktakes?limit=100"),
      ]);
      setItems(itemData.items); setWarehouses(warehouseData.warehouses); setBalances(balanceData.balances); setMovements(movementData.movements); setTransfers(transferData.transfers); setIssueRequests(issueData.requests); setStocktakes(stocktakeData.stocktakes);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load authorized inventory records."); }
  }, []);

  useEffect(() => { void Promise.resolve().then(refresh); }, [refresh]);

  async function submit(event: FormEvent<HTMLFormElement>, path: string, method: string, payload: (data: FormData) => unknown, success: string) {
    event.preventDefault(); const form = event.currentTarget; setBusy(true); setError(null); setNotice(null);
    try { await api(path, method, payload(new FormData(form))); form.reset(); setNotice(success); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Inventory update failed."); }
    finally { setBusy(false); }
  }

  const balanceColumns = useMemo(() => [
    { id: "item", header: "Item", accessorFn: (balance: Balance) => items.find((item) => item.id === balance.itemId)?.name ?? balance.itemId },
    { id: "warehouse", header: "Warehouse", accessorFn: (balance: Balance) => warehouses.find((warehouse) => warehouse.id === balance.warehouseId)?.name ?? balance.warehouseId },
    { accessorKey: "quantity", header: "On hand" },
    { id: "batch", header: "Batch", accessorFn: (balance: Balance) => balance.batchId ?? "Untracked" },
  ], [items, warehouses]);
  const movementColumns = useMemo(() => [
    { accessorKey: "occurredAt", header: "Recorded", accessorFn: (movement: Movement) => new Date(movement.occurredAt).toLocaleString() },
    { id: "item", header: "Item", accessorFn: (movement: Movement) => items.find((item) => item.id === movement.itemId)?.name ?? movement.itemId },
    { id: "warehouse", header: "Warehouse", accessorFn: (movement: Movement) => warehouses.find((warehouse) => warehouse.id === movement.warehouseId)?.name ?? movement.warehouseId },
    { accessorKey: "movementType", header: "Movement" },
    { accessorKey: "quantity", header: "Signed quantity" },
    { accessorKey: "sourceId", header: "Source reference" },
  ], [items, warehouses]);
  const transferColumns = useMemo(() => [
    { id: "item", header: "Item", accessorFn: (transfer: Transfer) => items.find((item) => item.id === transfer.itemId)?.name ?? transfer.itemId },
    { id: "source", header: "From", accessorFn: (transfer: Transfer) => warehouses.find((warehouse) => warehouse.id === transfer.sourceWarehouseId)?.name ?? transfer.sourceWarehouseId },
    { id: "destination", header: "To", accessorFn: (transfer: Transfer) => warehouses.find((warehouse) => warehouse.id === transfer.destinationWarehouseId)?.name ?? transfer.destinationWarehouseId },
    { accessorKey: "quantity", header: "Quantity" },
    { accessorKey: "status", header: "Status" },
    { accessorKey: "reason", header: "Reason" },
  ], [items, warehouses]);

  async function transferAction(transfer: Transfer, action: "decision" | "dispatch" | "receive", body?: unknown) {
    const path = `/api/v1/school/inventory/transfers/${transfer.id}/${action}`;
    setBusy(true); setError(null);
    try { await api(path, action === "decision" ? "PATCH" : "POST", body); setNotice(`Transfer ${action} recorded.`); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Transfer update failed."); }
    finally { setBusy(false); }
  }

  async function issueDecision(request: IssueRequest) {
    setBusy(true); setError(null);
    try { await api(`/api/v1/school/inventory/issue-requests/${request.id}/decision`, "PATCH", { decision: "APPROVE", reason: "Approved after inventory review.", lines: request.lines.map((line) => ({ lineId: line.id, approvedQuantity: line.requestedQuantity })) }); setNotice("Issue request approved and stock reserved."); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Issue approval failed."); }
    finally { setBusy(false); }
  }

  async function fulfillIssue(request: IssueRequest, line: IssueLine) {
    const quantity = Number(line.approvedQuantity) - Number(line.issuedQuantity);
    if (!(quantity > 0)) return;
    setBusy(true); setError(null);
    try { await api(`/api/v1/school/inventory/issue-requests/${request.id}/lines/${line.id}/issue`, "POST", { quantity: String(quantity), idempotencyKey: key() }); setNotice("Approved issue quantity recorded in the ledger."); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Issue fulfillment failed."); }
    finally { setBusy(false); }
  }

  async function stocktakeAction(take: Stocktake, decision: "SUBMIT" | "APPROVE") {
    setBusy(true); setError(null);
    try { await api(`/api/v1/school/inventory/stocktakes/${take.id}/decision`, "PATCH", { decision, ...(decision === "APPROVE" ? { reason: "Physical counts reviewed and approved." } : {}) }); setNotice(decision === "SUBMIT" ? "Stocktake submitted for independent review." : "Stocktake approved; reviewed variances were posted to the movement ledger."); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Stocktake update failed."); }
    finally { setBusy(false); }
  }

  async function countStocktakeItem(take: Stocktake, line: StocktakeLine, form: HTMLFormElement) {
    const data = new FormData(form); setBusy(true); setError(null);
    try { await api(`/api/v1/school/inventory/stocktakes/${take.id}/items/${line.id}/count`, "PATCH", { countedQuantity: data.get("countedQuantity"), reason: data.get("reason") || undefined }); setNotice("Physical count saved."); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Count could not be saved."); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header><p className="text-sm text-muted-foreground">School operations</p><h1 className="text-2xl font-semibold tracking-tight">Inventory</h1><p className="mt-1 text-sm text-muted-foreground">Manage stock from an immutable movement ledger with exact quantities and staged warehouse transfers.</p></header>
      <nav aria-label="Inventory sections" className="flex gap-2 overflow-x-auto border-b pb-3 text-sm">
        {[["overview", "/portal/inventory", "Overview"], ["items", "/portal/inventory/items", "Items"], ["warehouses", "/portal/inventory/warehouses", "Warehouses"], ["stock", "/portal/inventory/stock", "Stock ledger"], ["transfers", "/portal/inventory/transfers", "Transfers"], ["issues", "/portal/inventory/issues", "Stock issues"], ["stocktakes", "/portal/inventory/stocktakes", "Stocktakes"], ["expiry", "/portal/inventory/expiry", "Expiring batches"]].map(([keyName, href, label]) => <Link key={keyName} href={href} aria-current={section === keyName ? "page" : undefined} className={`whitespace-nowrap rounded-md px-3 py-2 ${section === keyName ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>{label}</Link>)}
      </nav>
      {error && <InlineAlert variant="destructive" title="Inventory request failed">{error}</InlineAlert>}
      {notice && <InlineAlert variant="success" title="Inventory updated">{notice}</InlineAlert>}

      {section === "overview" && <div className="grid gap-4 md:grid-cols-3">
        <Card><CardHeader><CardTitle>Items loaded</CardTitle></CardHeader><CardContent><p className="text-3xl font-semibold">{items.length}</p><p className="text-sm text-muted-foreground">Authorized list, capped at 100 records.</p></CardContent></Card>
        <Card><CardHeader><CardTitle>Warehouses loaded</CardTitle></CardHeader><CardContent><p className="text-3xl font-semibold">{warehouses.length}</p><p className="text-sm text-muted-foreground">Authorized active stores, capped at 100.</p></CardContent></Card>
        <Card><CardHeader><CardTitle>Movement lines loaded</CardTitle></CardHeader><CardContent><p className="text-3xl font-semibold">{movements.length}</p><p className="text-sm text-muted-foreground">Latest recorded ledger rows, capped at 100.</p></CardContent></Card>
        <Card className="md:col-span-3"><CardContent className="p-4 text-sm text-muted-foreground">Stock is shown as bounded records from the cached balance projection. Each movement service verifies that projection against the authoritative movement ledger before posting.</CardContent></Card>
      </div>}

      {section === "items" && <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Inventory items</CardTitle></CardHeader><CardContent><DataTable columns={[
          { accessorKey: "sku", header: "SKU" }, { accessorKey: "name", header: "Item" }, { accessorKey: "unitCode", header: "Unit" }, { accessorKey: "trackingType", header: "Tracking" }, { accessorKey: "reorderLevel", header: "Reorder at" }, { id: "batch", header: "Batch", accessorFn: (item: Item) => item.batchTracked ? "Required" : "No" },
        ]} data={items} emptyTitle="No inventory items" emptyDescription="Register school supplies and distinguish consumable goods from individually tracked assets." /></CardContent></Card>
        <Card><CardHeader><CardTitle>Add inventory item</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/inventory/items", "POST", (data) => ({ sku: data.get("sku"), name: data.get("name"), unitCode: data.get("unitCode"), trackingType: data.get("trackingType"), reorderLevel: data.get("reorderLevel") || "0", batchTracked: data.get("batchTracked") === "on", description: data.get("description") || undefined }), "Item added.")}>
          <Input name="sku" required placeholder="SKU" aria-label="SKU" /><Input name="name" required placeholder="Item name" aria-label="Item name" /><Input name="unitCode" required defaultValue="EA" placeholder="Unit code" aria-label="Unit code" /><Input name="reorderLevel" type="number" step="0.001" min="0" defaultValue="0" aria-label="Reorder level" /><label className="grid gap-1 text-sm">Tracking<select name="trackingType" className="h-10 rounded-md border bg-background px-3"><option value="CONSUMABLE">Consumable</option><option value="NON_CONSUMABLE">Non-consumable</option></select></label><Input name="description" placeholder="Description" aria-label="Description" /><label className="flex items-center gap-2 text-sm"><input name="batchTracked" type="checkbox" />Track batches and expiry</label><Button type="submit" disabled={busy}>Create item</Button>
        </form></CardContent></Card>
      </div>}

      {section === "warehouses" && <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
        <Card><CardHeader><CardTitle>Stores and warehouses</CardTitle></CardHeader><CardContent><DataTable columns={[
          { accessorKey: "code", header: "Code" }, { accessorKey: "name", header: "Warehouse" }, { accessorKey: "branchId", header: "Branch" }, { accessorKey: "responsibleEmployeeId", header: "Responsible employee" },
        ]} data={warehouses} emptyTitle="No warehouses configured" emptyDescription="Create branch-specific stores for school supplies." /></CardContent></Card>
        <Card><CardHeader><CardTitle>Add warehouse</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/inventory/warehouses", "POST", (data) => ({ code: data.get("code"), name: data.get("name"), responsibleEmployeeId: data.get("responsibleEmployeeId") || undefined }), "Warehouse added.")}>
          <Input name="code" required placeholder="Warehouse code" aria-label="Warehouse code" /><Input name="name" required placeholder="Warehouse name" aria-label="Warehouse name" /><Input name="responsibleEmployeeId" placeholder="Responsible employee ID (optional)" aria-label="Responsible employee ID" /><Button type="submit" disabled={busy}>Create warehouse</Button>
        </form></CardContent></Card>
      </div>}

      {section === "stock" && <div className="space-y-4">
        <Card><CardHeader><CardTitle>Stock balances</CardTitle></CardHeader><CardContent><DataTable columns={balanceColumns} data={balances} emptyTitle="No stock balances" emptyDescription="Post an opening quantity or approved receipt to establish ledger-backed balances." /></CardContent></Card>
        <div className="grid gap-4 xl:grid-cols-3">
          <Card><CardHeader><CardTitle>Post stock movement</CardTitle></CardHeader><CardContent><form className="grid gap-3 sm:grid-cols-2" onSubmit={(event) => void submit(event, "/api/v1/school/inventory/movements", "POST", (data) => ({ itemId: data.get("itemId"), warehouseId: data.get("warehouseId"), batchId: data.get("batchId") || undefined, movementType: data.get("movementType"), quantity: data.get("quantity"), unitCode: items.find((item) => item.id === data.get("itemId"))?.unitCode ?? "EA", sourceType: data.get("sourceType"), sourceId: data.get("sourceId"), reason: data.get("reason") || undefined, idempotencyKey: key() }), "Stock movement posted.")}>
            <label className="grid gap-1 text-sm">Item<select name="itemId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select item</option>{items.map((item) => <option key={item.id} value={item.id}>{item.sku} · {item.name}</option>)}</select></label><label className="grid gap-1 text-sm">Warehouse<select name="warehouseId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select warehouse</option>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label><label className="grid gap-1 text-sm">Movement<select name="movementType" className="h-10 rounded-md border bg-background px-3"><option value="OPENING_STOCK">Opening stock</option><option value="PURCHASE_RECEIPT">Purchase receipt</option><option value="STOCK_ISSUE">Stock issue</option><option value="STOCK_RETURN">Stock return</option><option value="ADJUSTMENT_IN">Positive adjustment</option><option value="ADJUSTMENT_OUT">Negative adjustment</option><option value="DAMAGED">Damaged</option><option value="EXPIRED">Expired</option><option value="PURCHASE_RETURN">Purchase return</option></select></label><Input name="quantity" type="number" step="0.001" min="0.001" required placeholder="Quantity" aria-label="Quantity" /><Input name="batchId" placeholder="Batch ID when required" aria-label="Batch ID" /><Input name="sourceType" required defaultValue="MANUAL" placeholder="Source type" aria-label="Source type" /><Input name="sourceId" required placeholder="Source reference" aria-label="Source reference" /><Input name="reason" placeholder="Reason (required for adjustments and write-offs)" aria-label="Reason" /><div className="sm:col-span-2"><Button type="submit" disabled={busy || items.length === 0 || warehouses.length === 0}>Post movement</Button></div>
          </form></CardContent></Card>
          <Card><CardHeader><CardTitle>Register item batch</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/inventory/batches", "POST", (data) => ({ itemId: data.get("itemId"), warehouseId: data.get("warehouseId"), batchNumber: data.get("batchNumber"), manufacturedAt: data.get("manufacturedAt") || undefined, expiresAt: data.get("expiresAt") || undefined, storageRequirements: data.get("storageRequirements") || undefined }), "Batch registered.")}>
            <label className="grid gap-1 text-sm">Batch-tracked item<select name="itemId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select item</option>{items.filter((item) => item.batchTracked).map((item) => <option key={item.id} value={item.id}>{item.sku} · {item.name}</option>)}</select></label><label className="grid gap-1 text-sm">Warehouse<select name="warehouseId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select warehouse</option>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label><Input name="batchNumber" required placeholder="Batch number" aria-label="Batch number" /><Input name="manufacturedAt" type="date" aria-label="Manufactured on" /><Input name="expiresAt" type="date" aria-label="Expires on" /><Input name="storageRequirements" placeholder="Storage requirements" aria-label="Storage requirements" /><Button type="submit" disabled={busy || items.every((item) => !item.batchTracked)}>Register batch</Button>
          </form></CardContent></Card>
          <Card><CardHeader><CardTitle>Configure reorder alert</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/inventory/reorder-rules", "POST", (data) => ({ itemId: data.get("itemId"), warehouseId: data.get("warehouseId"), minimumQuantity: data.get("minimumQuantity") || "0", reorderPoint: data.get("reorderPoint"), preferredOrder: data.get("preferredOrder"), maximumQuantity: data.get("maximumQuantity") || undefined }), "Warehouse reorder rule saved. Alerts do not place orders automatically.")}><label className="grid gap-1 text-sm">Item<select name="itemId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select item</option>{items.map((item) => <option key={item.id} value={item.id}>{item.sku} · {item.name}</option>)}</select></label><label className="grid gap-1 text-sm">Warehouse<select name="warehouseId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select warehouse</option>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label><div className="grid grid-cols-2 gap-2"><Input name="minimumQuantity" type="number" min="0" step="0.001" defaultValue="0" aria-label="Minimum quantity" /><Input name="reorderPoint" type="number" min="0" step="0.001" required placeholder="Reorder point" aria-label="Reorder point" /></div><div className="grid grid-cols-2 gap-2"><Input name="preferredOrder" type="number" min="0.001" step="0.001" required placeholder="Preferred order" aria-label="Preferred order quantity" /><Input name="maximumQuantity" type="number" min="0" step="0.001" placeholder="Maximum quantity" aria-label="Maximum quantity" /></div><Button type="submit" disabled={busy || items.length === 0 || warehouses.length === 0}>Save reorder rule</Button></form></CardContent></Card>
        </div>
        <Card><CardHeader><CardTitle>Movement ledger</CardTitle></CardHeader><CardContent><DataTable columns={movementColumns} data={movements} emptyTitle="No movements recorded" emptyDescription="Every posted receipt, issue, return, adjustment, or transfer is preserved in this ledger." /></CardContent></Card>
      </div>}

      {section === "transfers" && <div className="space-y-4">
        <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]"><Card><CardHeader><CardTitle>Warehouse transfer requests</CardTitle></CardHeader><CardContent><DataTable columns={transferColumns} data={transfers} emptyTitle="No transfers" emptyDescription="Approved stock stays in transit between dispatch and receipt." renderRowActions={(transfer) => <div className="flex flex-wrap gap-2">{transfer.status === "REQUESTED" && <><Button size="sm" disabled={busy} onClick={() => void transferAction(transfer, "decision", { decision: "APPROVE", reason: "Approved after review." })}>Approve</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void transferAction(transfer, "decision", { decision: "REJECT", reason: "Rejected after review." })}>Reject</Button></>}{transfer.status === "APPROVED" && <Button size="sm" disabled={busy} onClick={() => void transferAction(transfer, "dispatch")}>Dispatch</Button>}{transfer.status === "DISPATCHED" && <Button size="sm" variant="outline" disabled={busy} onClick={() => void transferAction(transfer, "receive")}>Receive</Button>}</div>} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Request a transfer</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/inventory/transfers", "POST", (data) => ({ itemId: data.get("itemId"), batchId: data.get("batchId") || undefined, sourceWarehouseId: data.get("sourceWarehouseId"), destinationWarehouseId: data.get("destinationWarehouseId"), quantity: data.get("quantity"), reason: data.get("reason"), idempotencyKey: key() }), "Transfer requested for approval.")}>
          <label className="grid gap-1 text-sm">Item<select name="itemId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select item</option>{items.map((item) => <option key={item.id} value={item.id}>{item.sku} · {item.name}</option>)}</select></label><label className="grid gap-1 text-sm">From<select name="sourceWarehouseId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Source warehouse</option>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label><label className="grid gap-1 text-sm">To<select name="destinationWarehouseId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Destination warehouse</option>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label><Input name="quantity" type="number" step="0.001" min="0.001" required placeholder="Quantity" aria-label="Transfer quantity" /><Input name="batchId" placeholder="Source batch ID when required" aria-label="Source batch ID" /><Input name="reason" required placeholder="Transfer reason" aria-label="Transfer reason" /><Button type="submit" disabled={busy || items.length === 0 || warehouses.length < 2}>Request transfer</Button>
        </form></CardContent></Card></div>
      </div>}

      {section === "issues" && <div className="space-y-4">
        <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]"><Card><CardHeader><CardTitle>Stock issue requests</CardTitle></CardHeader><CardContent><DataTable columns={[
          { accessorKey: "departmentName", header: "Department" }, { accessorKey: "reason", header: "Reason" }, { accessorKey: "status", header: "Status" }, { id: "lines", header: "Requested lines", accessorFn: (request: IssueRequest) => request.lines.map((line) => `${items.find((item) => item.id === line.itemId)?.name ?? line.itemId}: ${line.requestedQuantity}`).join(" · ") },
        ]} data={issueRequests} emptyTitle="No stock requests" emptyDescription="Department requests reserve stock only after independent approval." renderRowActions={(request) => <div className="flex gap-2">{request.status === "REQUESTED" && <Button size="sm" disabled={busy} onClick={() => void issueDecision(request)}>Approve and reserve</Button>}{["APPROVED", "PARTIALLY_ISSUED"].includes(request.status) && request.lines.filter((line) => line.approvedQuantity && Number(line.issuedQuantity) < Number(line.approvedQuantity)).map((line) => <Button key={line.id} size="sm" variant="outline" disabled={busy} onClick={() => void fulfillIssue(request, line)}>Issue remaining</Button>)}</div>} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Request stock</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/inventory/issue-requests", "POST", (data) => ({ warehouseId: data.get("warehouseId"), departmentName: data.get("departmentName"), reason: data.get("reason"), idempotencyKey: key(), lines: [{ itemId: data.get("itemId"), batchId: data.get("batchId") || undefined, quantity: data.get("quantity") }] }), "Issue request submitted for approval.")}>
          <label className="grid gap-1 text-sm">Warehouse<select name="warehouseId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select warehouse</option>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label><Input name="departmentName" required placeholder="Department" aria-label="Department" /><label className="grid gap-1 text-sm">Item<select name="itemId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select item</option>{items.map((item) => <option key={item.id} value={item.id}>{item.sku} · {item.name}</option>)}</select></label><Input name="quantity" type="number" min="0.001" step="0.001" required placeholder="Quantity" aria-label="Requested quantity" /><Input name="batchId" placeholder="Batch ID if required" aria-label="Batch ID" /><Input name="reason" required placeholder="Business reason" aria-label="Reason" /><Button type="submit" disabled={busy || items.length === 0 || warehouses.length === 0}>Request issue</Button>
        </form></CardContent></Card></div>
      </div>}

      {section === "stocktakes" && <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]"><Card><CardHeader><CardTitle>Physical stock verification</CardTitle></CardHeader><CardContent><DataTable columns={[
          { accessorKey: "reference", header: "Reference" }, { id: "warehouse", header: "Warehouse", accessorFn: (take: Stocktake) => warehouses.find((warehouse) => warehouse.id === take.warehouseId)?.name ?? take.warehouseId }, { accessorKey: "status", header: "Status" }, { id: "counted", header: "Counts", accessorFn: (take: Stocktake) => `${take.items.filter((line) => line.countedQuantity !== null).length}/${take.items.length}` },
        ]} data={stocktakes} emptyTitle="No stocktakes" emptyDescription="Begin a count snapshot to capture expected quantities before physical verification." renderRowActions={(take) => <div className="flex gap-2">{take.status === "IN_PROGRESS" && <Button size="sm" disabled={busy || take.items.some((line) => line.countedQuantity === null)} onClick={() => void stocktakeAction(take, "SUBMIT")}>Submit for review</Button>}{take.status === "SUBMITTED" && <Button size="sm" disabled={busy} onClick={() => void stocktakeAction(take, "APPROVE")}>Approve counts</Button>}</div>} /></CardContent></Card>
        <Card><CardHeader><CardTitle>Start stocktake</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/inventory/stocktakes", "POST", (data) => ({ warehouseId: data.get("warehouseId"), reference: data.get("reference"), idempotencyKey: key() }), "Stocktake started with a frozen expected-count snapshot.")}><label className="grid gap-1 text-sm">Warehouse<select name="warehouseId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select warehouse</option>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label><Input name="reference" required placeholder="Count reference" aria-label="Count reference" /><Button type="submit" disabled={busy || warehouses.length === 0}>Start count</Button></form></CardContent></Card></div>
        {stocktakes.filter((take) => take.status === "IN_PROGRESS").map((take) => <Card key={take.id}><CardHeader><CardTitle>{take.reference} · Count entries</CardTitle></CardHeader><CardContent><div className="grid gap-3 md:grid-cols-2">{take.items.map((line) => <form key={line.id} className="rounded-md border p-3" onSubmit={(event) => { event.preventDefault(); void countStocktakeItem(take, line, event.currentTarget); }}><p className="font-medium">{items.find((item) => item.id === line.itemId)?.name ?? line.itemId}</p><p className="text-sm text-muted-foreground">Expected {line.systemQuantity} · {line.batchKey === "UNTRACKED" ? "untracked" : `batch ${line.batchKey}`}</p><div className="mt-2 flex gap-2"><Input name="countedQuantity" type="number" min="0" step="0.001" defaultValue={line.countedQuantity ?? ""} required aria-label="Counted quantity" /><Input name="reason" placeholder="Variance reason" aria-label="Variance reason" /><Button size="sm" type="submit" disabled={busy}>Save count</Button></div></form>)}</div></CardContent></Card>)}
      </div>}

      <InventoryManagerExtras />
    </div>
  );
}
