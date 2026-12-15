"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button, Card, CardContent, CardHeader, CardTitle, DataTable, InlineAlert, Input } from "@arclivo/ui";

type Item = { id: string; sku: string; name: string; unitCode: string };
type Warehouse = { id: string; name: string };
type RequisitionLine = { id: string; itemId: string; quantity: string; description: string };
type Requisition = { id: string; requisitionNo: string; departmentName: string; reason: string; currency: string; status: string; lines: RequisitionLine[] };
type Quotation = { id: string; requisitionId: string; vendorId: string; quotationReference: string; currency: string; status: string; lines: Array<{ itemId: string; unitCostMinor: string }> };
type OrderLine = { id: string; itemId: string; quantity: string; receivedQuantity: string };
type PurchaseOrder = { id: string; orderNo: string; vendorId: string; status: string; currency: string; lines: OrderLine[] };
type ReceiptLine = { id: string; acceptedQuantityMilli: string; damagedQuantityMilli: string };
type Receipt = { id: string; receiptNo: string; orderId: string; receivedAt: string; lines: ReceiptLine[] };
type PurchaseReturn = { id: string; returnNo: string; receiptId: string; status: string; reason: string; replacementExpected: boolean; creditNoteReference: string | null; lines: Array<{ id: string; receiptLineId: string; quantity: string }> };
type Payload = { requisitions: Requisition[]; quotations: Quotation[]; purchaseOrders: PurchaseOrder[]; goodsReceipts: Receipt[] };
type ApiResult = { data?: Record<string, unknown>; error?: { message?: string } };
const url = "/api/v1/school/procurement/requisitions?limit=100";

async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(path, { method, headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const result = await response.json() as ApiResult;
  if (!response.ok) throw new Error(result.error?.message ?? "Procurement request failed.");
  return result.data as T;
}
function key() { return crypto.randomUUID(); }

export function ProcurementPortal() {
  const [data, setData] = useState<Payload>({ requisitions: [], quotations: [], purchaseOrders: [], goodsReceipts: [] });
  const [items, setItems] = useState<Item[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [purchaseReturns, setPurchaseReturns] = useState<PurchaseReturn[]>([]);
  const [quoteRequestId, setQuoteRequestId] = useState("");
  const [receiptOrderId, setReceiptOrderId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    try {
      setError(null);
      const [records, itemData, warehouseData, returnData] = await Promise.all([
        api<Payload>(url),
        api<{ items: Item[] }>("/api/v1/school/inventory/items?limit=100"),
        api<{ warehouses: Warehouse[] }>("/api/v1/school/inventory/warehouses?limit=100"),
        api<{ returns: PurchaseReturn[] }>("/api/v1/school/procurement/purchase-returns?limit=100"),
      ]);
      setData(records); setItems(itemData.items); setWarehouses(warehouseData.warehouses); setPurchaseReturns(returnData.returns);
      if (!quoteRequestId) setQuoteRequestId(records.requisitions.find((request) => request.status === "APPROVED")?.id ?? "");
      if (!receiptOrderId) setReceiptOrderId(records.purchaseOrders.find((order) => ["ISSUED", "PARTIALLY_RECEIVED"].includes(order.status))?.id ?? "");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load procurement records."); }
  }, [quoteRequestId, receiptOrderId]);
  useEffect(() => { void Promise.resolve().then(refresh); }, [refresh]);

  async function submit(event: FormEvent<HTMLFormElement>, path: string, method: string, makeBody: (form: FormData) => unknown, success: string) {
    event.preventDefault(); setBusy(true); setError(null); setNotice(null);
    try { await api(path, method, makeBody(new FormData(event.currentTarget))); setNotice(success); event.currentTarget.reset(); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Procurement update failed."); }
    finally { setBusy(false); }
  }
  async function decide(request: Requisition, decision: "APPROVE" | "REJECT") {
    setBusy(true); setError(null);
    try { await api(`/api/v1/school/procurement/requisitions/${request.id}/decision`, "PATCH", { decision, reason: decision === "APPROVE" ? "Approved after budget and need review." : "Rejected after review." }); setNotice(`Requisition ${decision.toLowerCase()}d.`); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Requisition decision failed."); }
    finally { setBusy(false); }
  }
  async function decideReturn(record: PurchaseReturn, decision: "APPROVE" | "REJECT") {
    setBusy(true); setError(null);
    try { await api(`/api/v1/school/procurement/purchase-returns/${record.id}/decision`, "PATCH", { decision, reason: decision === "APPROVE" ? "Approved after vendor confirmation and stock review." : "Rejected after review." }); setNotice(`Return ${record.returnNo} ${decision.toLowerCase()}d.`); await refresh(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Purchase return decision failed."); }
    finally { setBusy(false); }
  }
  const selectedRequest = data.requisitions.find((request) => request.id === quoteRequestId);
  const selectedOrder = data.purchaseOrders.find((order) => order.id === receiptOrderId);
  const reqColumns = useMemo(() => [
    { accessorKey: "requisitionNo", header: "Requisition" }, { accessorKey: "departmentName", header: "Department" }, { accessorKey: "reason", header: "Reason" }, { accessorKey: "currency", header: "Currency" }, { accessorKey: "status", header: "Status" },
    { id: "items", header: "Requested items", accessorFn: (request: Requisition) => request.lines.map((line) => `${items.find((item) => item.id === line.itemId)?.name ?? line.itemId} · ${line.quantity}`).join("; ") },
  ], [items]);

  return <div className="space-y-6 p-4 md:p-6">
    <header><p className="text-sm text-muted-foreground"><Link href="/portal/operations" className="underline">School operations</Link> / Procurement</p><h1 className="text-2xl font-semibold">Procurement</h1><p className="mt-1 text-sm text-muted-foreground">Capture real supplier quotations, record an independent approval, issue a purchase order, and receive only delivered goods into stock.</p></header>
    {error && <InlineAlert variant="destructive" title="Procurement request failed">{error}</InlineAlert>}{notice && <InlineAlert variant="success" title="Procurement updated">{notice}</InlineAlert>}
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)]">
      <Card><CardHeader><CardTitle>Purchase requisitions</CardTitle></CardHeader><CardContent><DataTable columns={reqColumns} data={data.requisitions} emptyTitle="No requisitions" emptyDescription="Purchase requests do not create expenses or stock receipts." renderRowActions={(request) => request.status === "SUBMITTED" ? <div className="flex gap-2"><Button size="sm" disabled={busy} onClick={() => void decide(request, "APPROVE")}>Approve</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void decide(request, "REJECT")}>Reject</Button></div> : null} /></CardContent></Card>
      <Card><CardHeader><CardTitle>Request a purchase</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, url, "POST", (form) => ({ departmentName: form.get("departmentName"), reason: form.get("reason"), priority: form.get("priority"), requiredAt: form.get("requiredAt") || undefined, currency: form.get("currency"), idempotencyKey: key(), lines: [{ itemId: form.get("itemId"), description: form.get("description"), quantity: form.get("quantity"), estimatedUnitCostMinor: form.get("estimatedUnitCostMinor") ? Number(form.get("estimatedUnitCostMinor")) : undefined }] }), "Requisition submitted for approval.")}>
        <Input name="departmentName" required placeholder="Department" aria-label="Department" /><Input name="reason" required placeholder="Business reason" aria-label="Business reason" /><label className="grid gap-1 text-sm">Item<select name="itemId" className="h-10 rounded-md border bg-background px-3" required defaultValue=""><option value="" disabled>Select inventory item</option>{items.map((item) => <option key={item.id} value={item.id}>{item.sku} · {item.name}</option>)}</select></label><Input name="description" required placeholder="Item description" aria-label="Item description" /><Input name="quantity" required type="number" min="0.001" step="0.001" placeholder="Quantity" aria-label="Quantity" /><Input name="estimatedUnitCostMinor" type="number" min="0" step="1" placeholder="Estimated cost in minor units" aria-label="Estimated unit cost" /><div className="grid grid-cols-2 gap-2"><select name="priority" className="h-10 rounded-md border bg-background px-3"><option>NORMAL</option><option>LOW</option><option>HIGH</option><option>URGENT</option></select><Input name="currency" required defaultValue="INR" aria-label="Currency" /></div><Input name="requiredAt" type="date" aria-label="Required by" /><Button type="submit" disabled={busy || items.length === 0}>Submit request</Button>
      </form></CardContent></Card>
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <Card><CardHeader><CardTitle>Record a supplier quotation</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/procurement/quotations", "POST", (form) => {
        const request = data.requisitions.find((entry) => entry.id === form.get("requisitionId"));
        return { requisitionId: form.get("requisitionId"), vendorId: form.get("vendorId"), quotationReference: form.get("quotationReference"), currency: request?.currency, deliveryMinor: Number(form.get("deliveryMinor") || 0), taxMinor: Number(form.get("taxMinor") || 0), validUntil: form.get("validUntil") || undefined, terms: form.get("terms") || undefined, lines: request?.lines.map((line) => ({ itemId: line.itemId, quantity: line.quantity, unitCostMinor: Number(form.get(`cost-${line.id}`) || 0) })) ?? [] };
      }, "Actual supplier quotation recorded.")}>
        <label className="grid gap-1 text-sm">Approved request<select name="requisitionId" className="h-10 rounded-md border bg-background px-3" required value={quoteRequestId} onChange={(event) => setQuoteRequestId(event.target.value)}><option value="" disabled>Select approved request</option>{data.requisitions.filter((request) => request.status === "APPROVED").map((request) => <option key={request.id} value={request.id}>{request.requisitionNo} · {request.departmentName}</option>)}</select></label>
        {selectedRequest?.lines.map((line) => <label className="grid gap-1 text-sm" key={line.id}>{items.find((item) => item.id === line.itemId)?.name ?? line.itemId} · {line.quantity} <Input name={`cost-${line.id}`} required type="number" min="0" step="1" placeholder="Actual quoted unit price, minor units" /></label>)}
        <Input name="vendorId" required placeholder="Existing vendor ID" aria-label="Existing vendor ID" /><Input name="quotationReference" required placeholder="Supplier quotation reference" aria-label="Supplier quotation reference" /><div className="grid grid-cols-2 gap-2"><Input name="deliveryMinor" type="number" min="0" step="1" defaultValue="0" aria-label="Delivery charge, minor units" /><Input name="taxMinor" type="number" min="0" step="1" defaultValue="0" aria-label="Tax, minor units" /></div><Input name="validUntil" type="date" aria-label="Quotation valid until" /><Input name="terms" placeholder="Delivery terms" aria-label="Delivery terms" /><Button type="submit" disabled={busy || !selectedRequest}>Record quotation</Button>
      </form></CardContent></Card>
      <Card><CardHeader><CardTitle>Supplier comparison</CardTitle></CardHeader><CardContent><DataTable columns={[{ id: "request", header: "Request", accessorFn: (quote: Quotation) => data.requisitions.find((request) => request.id === quote.requisitionId)?.requisitionNo ?? quote.requisitionId }, { accessorKey: "vendorId", header: "Vendor" }, { accessorKey: "quotationReference", header: "Quote ref" }, { accessorKey: "currency", header: "Currency" }, { accessorKey: "status", header: "Status" }, { id: "lines", header: "Quoted price", accessorFn: (quote: Quotation) => quote.lines.map((line) => `${items.find((item) => item.id === line.itemId)?.name ?? line.itemId}: ${line.unitCostMinor}`).join(" · ") }]} data={data.quotations} emptyTitle="No supplier quotations" emptyDescription="Only recorded vendor quotations appear here; supplier choice remains explicit." /></CardContent></Card>
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <Card><CardHeader><CardTitle>Issue purchase order from a selected quote</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/procurement/purchase-orders", "POST", (form) => ({ quotationId: form.get("quotationId"), deliveryAddress: form.get("deliveryAddress"), expectedAt: form.get("expectedAt") || undefined, terms: form.get("terms") || undefined }), "Purchase order issued; no payment was recorded.")}><label className="grid gap-1 text-sm">Supplier quotation<select name="quotationId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select an unselected quotation</option>{data.quotations.filter((quote) => quote.status === "RECORDED").map((quote) => <option key={quote.id} value={quote.id}>{quote.quotationReference} · Vendor {quote.vendorId} · {quote.currency}</option>)}</select></label><Input name="deliveryAddress" required placeholder="Delivery address" aria-label="Delivery address" /><Input name="expectedAt" type="date" aria-label="Expected delivery" /><Input name="terms" placeholder="Approved purchase terms" aria-label="Terms" /><Button type="submit" disabled={busy || data.quotations.every((quote) => quote.status !== "RECORDED")}>Issue purchase order</Button></form><div className="mt-4"><DataTable columns={[{ accessorKey: "orderNo", header: "Purchase order" }, { accessorKey: "vendorId", header: "Vendor" }, { accessorKey: "currency", header: "Currency" }, { accessorKey: "status", header: "Status" }]} data={data.purchaseOrders} emptyTitle="No purchase orders" emptyDescription="Orders are not supplier invoices or payment records." /></div></CardContent></Card>
      <Card><CardHeader><CardTitle>Receive delivered goods</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/procurement/goods-receipts", "POST", (form) => { const order = data.purchaseOrders.find((entry) => entry.id === form.get("orderId")); const line = order?.lines[0]; return { orderId: form.get("orderId"), warehouseId: form.get("warehouseId"), idempotencyKey: key(), lines: line ? [{ purchaseOrderLineId: line.id, acceptedQuantity: form.get("acceptedQuantity"), damagedQuantity: form.get("damagedQuantity") || "0", batchNumber: form.get("batchNumber") || undefined, expiresAt: form.get("expiresAt") || undefined }] : [] }; }, "Goods receipt posted to inventory for accepted stock.")}>
        <label className="grid gap-1 text-sm">Open order<select name="orderId" required value={receiptOrderId} onChange={(event) => setReceiptOrderId(event.target.value)} className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select order</option>{data.purchaseOrders.filter((order) => ["ISSUED", "PARTIALLY_RECEIVED"].includes(order.status)).map((order) => <option key={order.id} value={order.id}>{order.orderNo} · Vendor {order.vendorId}</option>)}</select></label><p className="text-sm text-muted-foreground">{selectedOrder?.lines[0] ? `${items.find((item) => item.id === selectedOrder.lines[0]?.itemId)?.name ?? selectedOrder.lines[0].itemId} · outstanding ${Number(selectedOrder.lines[0].quantity) - Number(selectedOrder.lines[0].receivedQuantity)}` : "Select an order with an open item line."}</p><label className="grid gap-1 text-sm">Warehouse<select name="warehouseId" required defaultValue="" className="h-10 rounded-md border bg-background px-3"><option value="" disabled>Select receiving warehouse</option>{warehouses.map((warehouse) => <option key={warehouse.id} value={warehouse.id}>{warehouse.name}</option>)}</select></label><Input name="acceptedQuantity" required type="number" min="0" step="0.001" defaultValue="0" aria-label="Accepted quantity" /><Input name="damagedQuantity" type="number" min="0" step="0.001" defaultValue="0" aria-label="Damaged or rejected quantity" /><Input name="batchNumber" placeholder="Required for batch-tracked goods" aria-label="Batch number" /><Input name="expiresAt" type="date" aria-label="Batch expiry date" /><Button type="submit" disabled={busy || !selectedOrder || warehouses.length === 0}>Record actual receipt</Button></form><div className="mt-4"><DataTable columns={[{ accessorKey: "receiptNo", header: "Receipt" }, { accessorKey: "receivedAt", header: "Received" }]} data={data.goodsReceipts} emptyTitle="No goods receipts" emptyDescription="Only physically accepted quantities increase available inventory." /></div></CardContent></Card>
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <Card><CardHeader><CardTitle>Purchase returns</CardTitle></CardHeader><CardContent><DataTable columns={[{ accessorKey: "returnNo", header: "Return" }, { accessorKey: "status", header: "Status" }, { accessorKey: "reason", header: "Reason" }, { id: "lines", header: "Quantities", accessorFn: (record: PurchaseReturn) => record.lines.map((line) => line.quantity).join(", ") }, { id: "vendor", header: "Vendor record", accessorFn: (record: PurchaseReturn) => record.replacementExpected ? "Replacement expected" : record.creditNoteReference ?? "—" }]} data={purchaseReturns} emptyTitle="No purchase returns" emptyDescription="Requests remain pending until independently reviewed; approval posts a stock return movement." renderRowActions={(record) => record.status === "REQUESTED" ? <div className="flex gap-2"><Button size="sm" disabled={busy} onClick={() => void decideReturn(record, "APPROVE")}>Approve</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void decideReturn(record, "REJECT")}>Reject</Button></div> : null} /></CardContent></Card>
      <Card><CardHeader><CardTitle>Request a supplier return</CardTitle></CardHeader><CardContent><form className="space-y-3" onSubmit={(event) => void submit(event, "/api/v1/school/procurement/purchase-returns", "POST", (form) => { const selection = String(form.get("receiptLine") ?? "").split("|"); const receipt = data.goodsReceipts.find((entry) => entry.id === selection[0]); const line = receipt?.lines.find((entry) => entry.id === selection[1]); return { orderId: selection[2], receiptId: receipt?.id, reason: form.get("reason"), vendorConfirmation: form.get("vendorConfirmation") || undefined, replacementExpected: form.get("replacementExpected") === "on", creditNoteReference: form.get("creditNoteReference") || undefined, idempotencyKey: key(), lines: line ? [{ receiptLineId: line.id, quantity: form.get("quantity") }] : [] }; }, "Purchase return submitted for independent review.")}>
        <label className="grid gap-1 text-sm">Accepted receipt line<select name="receiptLine" className="h-10 rounded-md border bg-background px-3" required defaultValue=""><option value="" disabled>Select accepted goods</option>{data.goodsReceipts.flatMap((receipt) => receipt.lines.filter((line) => Number(line.acceptedQuantityMilli) > 0).map((line) => <option key={line.id} value={`${receipt.id}|${line.id}|${receipt.orderId}`}>{receipt.receiptNo} · {data.purchaseOrders.find((order) => order.id === receipt.orderId)?.orderNo ?? "Order"} · accepted {Number(line.acceptedQuantityMilli) / 1000}</option>))}</select></label>
        <Input name="quantity" required type="number" min="0.001" step="0.001" placeholder="Return quantity" aria-label="Return quantity" /><Input name="reason" required minLength={3} placeholder="Return reason" aria-label="Return reason" /><Input name="vendorConfirmation" placeholder="Vendor confirmation (optional)" aria-label="Vendor confirmation" /><Input name="creditNoteReference" placeholder="Credit note reference (optional)" aria-label="Credit note reference" /><label className="flex items-center gap-2 text-sm"><input name="replacementExpected" type="checkbox" /> Replacement expected</label><Button type="submit" disabled={busy || data.goodsReceipts.every((receipt) => receipt.lines.every((line) => Number(line.acceptedQuantityMilli) <= 0))}>Submit return request</Button>
      </form></CardContent></Card>
    </div>
  </div>;
}
