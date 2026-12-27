"use client";

import { useState, type FormEvent } from "react";
import { Button, Input } from "@arclivo/ui";
import { formatBillingAmount, formatBillingDate } from "./billing-format";

type Quote = { currency: string; renewalDate: string; currentMinor: string; replacementMinor: string;
  added: string[]; removed: string[]; immediateAdjustment: { chargeMinor: string; creditMinor: string } | null };

export function BillingPlanChangePreview({ subscriptionId }: { subscriptionId: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [quote, setQuote] = useState<Quote>();
  async function preview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    setPending(true); setError(""); setQuote(undefined);
    try {
      const response = await fetch("/api/platform/billing/subscriptions/plan-preview", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId, planCode: data.get("planCode") }),
      });
      const result = await response.json();
      if (response.ok) setQuote(result.data);
      else setError(result.error?.message ?? "Plan preview is unavailable.");
    } catch { setError("Unable to preview the replacement plan."); }
    finally { setPending(false); }
  }
  return <form onSubmit={preview} className="grid gap-2">
    <label className="grid gap-1 text-sm">Published replacement plan code<Input name="planCode" maxLength={40} required disabled={pending} onChange={() => { setQuote(undefined); setError(""); }} /></label>
    <Button type="submit" size="sm" variant="outline" loading={pending} className="w-fit">Preview plan change</Button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {quote && <div className="space-y-1 rounded border p-2 text-sm" role="status">
      <p>Current base charge {formatBillingAmount(quote.currency, quote.currentMinor)}</p>
      <p>Estimated replacement base charge {formatBillingAmount(quote.currency, quote.replacementMinor)} · {formatBillingDate(quote.renewalDate)}</p>
      {quote.added.length > 0 && <p>Added features {quote.added.join(", ")}</p>}
      {quote.removed.length > 0 && <p>Removed features {quote.removed.join(", ")}</p>}
      {quote.immediateAdjustment && <p>Mid-period estimate · Charge {formatBillingAmount(quote.currency, quote.immediateAdjustment.chargeMinor)}
        {" · Credit " + formatBillingAmount(quote.currency, quote.immediateAdjustment.creditMinor)}</p>}
    </div>}
  </form>;
}
