"use client";

import { useRef, useState } from "react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, NativeSelect } from "@arclivo/ui";
import { getBillingCycleMonths } from "@arclivo/billing/billing-periods";
import { formatBillingAmount } from "./billing-format";
import { storageQuote, type StorageOffer } from "./storage-quote";
import { SchoolInvoiceCheckout } from "./school-invoice-checkout";

export function SchoolStorageOrder({
  offers,
  subscriptionId,
}: {
  offers: StorageOffer[];
  subscriptionId: string;
}) {
  const [code, setCode] = useState(offers[0]?.code);
  const [count, setCount] = useState("1");
  const [busy, setBusy] = useState(false);
  const [invoice, setInvoice] = useState("");
  const [error, setError] = useState("");
  const request = useRef("");
  const pack = offers.find((item) => item.code === code);
  if (!pack) return null;
  const quantity = Number(count);
  const totals = storageQuote(pack, quantity);
  const months = getBillingCycleMonths(pack.cycle);
  const duration = months === 1 ? "1 month" : months + " months";
  function reset() {
    request.current = "";
    setError("");
  }

  async function order() {
    if (!pack || !totals || busy) return;
    setBusy(true);
    setError("");
    try {
      request.current ||= crypto.randomUUID();
      const response = await fetch("/api/v1/school/billing/storage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          subscriptionId,
          currency: pack.currency,
          quantity,
          expectedTotalMinor: totals.totalMinor.toString(),
          requestId: request.current,
          confirm: true,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.data?.id)
        throw new Error(result.error?.message || "Could not create the invoice.");
      if (result.data.status === "PAID") window.location.reload();
      else setInvoice(result.data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check Billing before retrying.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Buy extra storage</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex flex-wrap gap-3">
          <label className="grid min-w-0 flex-1 gap-1">
            Storage pack
            <NativeSelect
              value={code}
              disabled={busy || !!invoice}
              onChange={(event) => {
                reset();
                setCode(event.target.value);
              }}
            >
              {offers.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name} · {item.gib} GiB · {formatBillingAmount(item.currency, item.price)} ·{" "}
                  {item.cycle.replaceAll("_", " ")}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="grid w-28 gap-1">
            Quantity
            <Input
              type="number"
              min={1}
              max={1000}
              value={count}
              disabled={busy || !!invoice}
              onChange={(event) => {
                reset();
                setCount(event.target.value);
              }}
            />
          </label>
        </div>
        <div aria-live="polite">
          {totals ? (
            <>
              <p className="font-semibold">
                +{quantity * pack.gib} GiB for {duration} ·{" "}
                {formatBillingAmount(pack.currency, totals.totalMinor)} total
              </p>
              {pack.tax && (
                <p>
                  Includes {formatBillingAmount(pack.currency, totals.taxMinor)} {pack.tax.code}
                </p>
              )}
            </>
          ) : (
            "Choose 1 to 1,000 packs within the payment limit."
          )}
        </div>
        <p className="text-muted-foreground">
          Starts after full payment. Requires this subscription to stay active. No automatic charge
          or renewal. Files stay available after expiry, but uploads pause if the limit is reached.
        </p>
        {error && <p role="alert">{error}</p>}
        {invoice ? (
          <div className="flex flex-wrap items-center gap-3">
            <a className="underline" href={"/api/v1/school/billing/invoices/" + invoice + "/pdf"}>
              Review invoice PDF
            </a>
            <SchoolInvoiceCheckout invoiceId={invoice} />
          </div>
        ) : (
          <Button type="button" disabled={!totals || busy} onClick={order}>
            {busy ? "Preparing invoice…" : "Confirm and create invoice"}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
