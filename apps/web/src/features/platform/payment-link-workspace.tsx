"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge, Button, Card, CardContent, EmptyState, Input, NativeSelect } from "@arclivo/ui";
import { formatBillingAmount, formatBillingDate } from "./billing-format";

type PayableInvoice = {
  id: string; invoiceNumber: string; currency: string; outstandingMinor: string; dueDate: Date | null;
  school: { name: string; schoolCode: string };
};
type PaymentLink = {
  id: string; providerLinkId: string; shortUrl: string; status: string; amountMinor: string; currency: string;
  expiresAt: Date | null; createdAt: Date; paidAt: Date | null; invoice: { invoiceNumber: string; school: { name: string; schoolCode: string } };
};

export function PaymentLinkWorkspace({ payableInvoices, items }: { payableInvoices: PayableInvoice[]; items: PaymentLink[] }) {
  const router = useRouter();
  const [invoiceId, setInvoiceId] = useState(payableInvoices[0]?.id ?? "");
  const [expiryDays, setExpiryDays] = useState("30");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const selected = payableInvoices.find((invoice) => invoice.id === invoiceId);

  async function createLink() {
    if (!invoiceId) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/platform/billing/payment-links", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId, expiryDays: Number(expiryDays) }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) { setError(result?.error?.message ?? "The payment link could not be created."); return; }
      setMessage("Payment link created. Copy it and share it with the school billing contact.");
      router.refresh();
    } catch { setError("Billing is temporarily unavailable. Try again."); }
    finally { setBusy(false); }
  }

  async function cancel(id: string) {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/platform/billing/payment-links/${id}/cancel`, { method: "POST" });
      const result = await response.json().catch(() => null);
      if (!response.ok) { setError(result?.error?.message ?? "The payment link could not be cancelled."); return; }
      setMessage("Payment link cancelled."); router.refresh();
    } catch { setError("Billing is temporarily unavailable. Try again."); }
    finally { setBusy(false); }
  }

  return <div className="space-y-5">
    <Card><CardContent className="space-y-4 p-4">
      <h2 className="font-semibold">Create an invoice payment link</h2>
      <p className="text-sm text-muted-foreground">The provider link is fixed to the current invoice balance. A settled invoice cannot be charged again through this link.</p>
      {payableInvoices.length ? <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_10rem_auto] md:items-end">
        <label className="grid gap-1 text-sm">Invoice
          <NativeSelect value={invoiceId} onChange={(event) => setInvoiceId(event.target.value)}>
            {payableInvoices.map((invoice) => <option key={invoice.id} value={invoice.id}>
              {invoice.invoiceNumber} · {invoice.school.name} ({invoice.school.schoolCode}) · {formatBillingAmount(invoice.currency, invoice.outstandingMinor)} due
            </option>)}
          </NativeSelect>
        </label>
        <label className="grid gap-1 text-sm">Expires in days<Input type="number" min={1} max={180} value={expiryDays} onChange={(event) => setExpiryDays(event.target.value)} /></label>
        <Button type="button" disabled={busy || !selected || Number(expiryDays) < 1 || Number(expiryDays) > 180} onClick={() => void createLink()}>
          {busy ? "Saving…" : "Generate link"}
        </Button>
      </div> : <p className="text-sm text-muted-foreground">No issued invoices have an outstanding balance.</p>}
      {selected && <p className="text-xs text-muted-foreground">Current amount: {formatBillingAmount(selected.currency, selected.outstandingMinor)} · Due {formatBillingDate(selected.dueDate)}</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {message && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{message}</p>}
      <p className="text-xs text-muted-foreground">Razorpay test mode only. Email and SMS are disabled here; share links only through an authorized, reviewed channel.</p>
    </CardContent></Card>

    <section aria-label="Generated payment links" className="space-y-3">
      {items.length ? items.map((link) => <Card key={link.id}><CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="min-w-56 space-y-1">
          <p className="font-medium">{link.invoice.invoiceNumber} · {link.invoice.school.name}</p>
          <p className="text-xs text-muted-foreground">{link.invoice.school.schoolCode} · Created {formatBillingDate(link.createdAt)} · Expires {formatBillingDate(link.expiresAt)}</p>
          <p className="text-sm font-medium tabular-nums">{formatBillingAmount(link.currency, link.amountMinor)}</p>
        </div>
        <Badge variant={link.status === "PAID" ? "success" : link.status === "RECONCILIATION_REQUIRED" ? "destructive" : "secondary"}>
          {link.status.replaceAll("_", " ")}
        </Badge>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={async () => {
            try { await navigator.clipboard.writeText(link.shortUrl); setMessage("Payment link copied."); setError(""); }
            catch { setError("Copy failed. Open the link and copy its address from the browser."); }
          }}>Copy link</Button>
          <Button asChild type="button" variant="outline" size="sm"><a href={link.shortUrl} target="_blank" rel="noreferrer">Preview payment page</a></Button>
          {link.status === "CREATED" && <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => void cancel(link.id)}>Cancel</Button>}
        </div>
      </CardContent></Card>) : <EmptyState title="No payment links yet" description="Generate a link from an issued invoice that still has an outstanding balance." />}
    </section>
  </div>;
}
