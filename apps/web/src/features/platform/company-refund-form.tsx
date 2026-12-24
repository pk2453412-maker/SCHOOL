"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "@arclivo/ui";

export function CompanyRefundForm({ paymentId, currency }: { paymentId: string; currency: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const values = Object.fromEntries(new FormData(event.currentTarget));
      const response = await fetch("/api/platform/billing/refunds", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentId, ...values }) });
      const result = await response.json().catch(() => null);
      if (!response.ok) { setError(result?.error?.message ?? "Unable to request a refund."); return; }
      router.push("/admin/billing/refunds?record=" + encodeURIComponent(String(result.data.id)));
      router.refresh();
    } catch { setError("The refund service is unavailable."); }
    finally { setPending(false); }
  }
  return <details className="w-full rounded-md border border-border p-2">
    <summary className="cursor-pointer px-1 py-1 text-sm font-medium text-primary">Request refund</summary>
    <form className="grid gap-3 p-2" onSubmit={submit}>
      <label className="grid gap-1 text-sm font-medium">Amount in minor units ({currency})<Input name="amountMinor" required inputMode="numeric" pattern="[0-9]{1,19}" maxLength={19} /></label>
      <label className="grid gap-1 text-sm font-medium">Reason<Input name="reason" required maxLength={500} /></label>
      <p className="text-xs text-muted-foreground">A different Admin must approve this request.</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" size="sm" loading={pending}>Submit refund request</Button>
    </form>
  </details>;
}
