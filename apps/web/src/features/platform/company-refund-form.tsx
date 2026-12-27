"use client";

import { formatBillingAmount, parseBillingAmount } from "./billing-format";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "@arclivo/ui";

export function CompanyRefundForm({ paymentId, currency, available }: { available: string; paymentId: string; currency: string }) {
  const submission = useRef<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  const limit = formatBillingAmount(currency, available);
  if (BigInt(available) <= 0n) return <span className="text-xs text-muted-foreground">No refundable balance</span>;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = new FormData(event.currentTarget);
    const amountMinor = parseBillingAmount(currency, String(fields.get("amount")));
    if (!amountMinor || BigInt(amountMinor) > BigInt(available)) {
      setError("Enter a positive amount up to " + limit + " using the currency’s decimal precision.");
      return;
    }
    setPending(true);
    setError("");
    try {
      submission.current ??= crypto.randomUUID();
      const response = await fetch("/api/platform/billing/refunds", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId, submissionId: submission.current, amountMinor, reason: fields.get("reason") }) });
      const result = await response.json().catch(() => null);
      if (!response.ok) { setPending(false); setError(result?.error?.message ?? "Unable to request a refund."); return; }
      router.push("/admin/billing/refunds?record=" + encodeURIComponent(String(result.data.id)));
      router.refresh();
    } catch { setPending(false); setError("The refund service is unavailable."); }
  }
  return <details className="w-full rounded-md border border-border p-2">
    <summary className="cursor-pointer px-1 py-1 text-sm font-medium text-primary">Request refund · {limit} available</summary>
    <form className="grid gap-3 p-2" onSubmit={submit}>
      <label className="grid gap-1 text-sm font-medium">Amount ({currency})<Input name="amount" required inputMode="decimal" maxLength={26} /></label>
      <label className="grid gap-1 text-sm font-medium">Reason<Input name="reason" required maxLength={500} /></label>
      <p className="text-xs text-muted-foreground">A different Admin must approve this request.</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="sm" disabled={pending} loading={pending}>Submit refund request</Button>
    </form>
  </details>;
}
