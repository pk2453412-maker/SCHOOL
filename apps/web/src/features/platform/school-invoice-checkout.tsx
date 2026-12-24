"use client";

import { useState } from "react";
import { Button } from "@arclivo/ui";

type CheckoutOrder = { keyId: string; orderId: string; paymentId: string; amountMinor: string; currency: string };
type CheckoutResponse = {
  data?: CheckoutOrder & { status?: string; invoiceStatus?: string; reconciliationRequired?: boolean };
  error?: { message?: string } | null;
};

function loadCheckoutScript() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout="true"]');
    const script = existing ?? document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpayCheckout = "true";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("The payment checkout could not load."));
    if (!existing) document.head.appendChild(script);
  });
}

async function responseBody(response: Response) {
  const body = await response.json() as CheckoutResponse;
  if (!response.ok || !body.data) throw new Error(body.error?.message || "Online checkout is unavailable.");
  return body.data;
}

export function SchoolInvoiceCheckout({ invoiceId }: { invoiceId: string }) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function startCheckout() {
    setPending(true);
    setMessage("");
    try {
      const order = await responseBody(await fetch(`/api/v1/school/billing/invoices/${invoiceId}/checkout`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", cache: "no-store",
      }));
      await loadCheckoutScript();
      if (!window.Razorpay) throw new Error("The payment checkout is unavailable.");
      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: Number(order.amountMinor),
        currency: order.currency,
        name: "Arclivo School Cloud",
        description: "Invoice payment",
        order_id: order.orderId,
        theme: { color: "#3156D8" },
        modal: { ondismiss: () => { setPending(false); setMessage("Checkout closed. The invoice balance has not been changed."); } },
        handler: (result) => {
          void (async () => {
            try {
              const verified = await responseBody(await fetch("/api/v1/school/billing/invoices/checkout/verify", {
                method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store",
                body: JSON.stringify({ paymentId: result.razorpay_payment_id, orderId: order.orderId,
                  signature: result.razorpay_signature }),
              }));
              setMessage(verified.reconciliationRequired
                ? "The provider confirmed payment. An administrator must review its invoice allocation."
                : verified.status === "CAPTURED" ? "Payment verified. The invoice balance is updated."
                  : "Payment is still being confirmed. Refresh the invoice shortly.");
              if (!verified.reconciliationRequired && verified.status === "CAPTURED") window.location.reload();
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Payment is pending provider reconciliation.");
            } finally { setPending(false); }
          })();
        },
      });
      checkout.on("payment.failed", (failure) => {
        setPending(false);
        setMessage(failure.error?.description || "The provider reported that payment failed.");
      });
      checkout.open();
    } catch (error) {
      setPending(false);
      setMessage(error instanceof Error ? error.message : "Online checkout is unavailable.");
    }
  }

  return <div className="flex flex-col items-end gap-1">
    <Button type="button" disabled={pending} onClick={() => void startCheckout()}>
      {pending ? "Preparing checkout…" : "Pay online"}
    </Button>
    {message && <p role="status" className="max-w-xs text-right text-xs text-muted-foreground">{message}</p>}
  </div>;
}
