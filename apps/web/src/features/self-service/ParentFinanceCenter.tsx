"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import type { RazorpayCheckoutResult } from "@/types/razorpay-checkout";
import { useParentContext } from "@/features/parent-portal/ParentContextProvider";
import { usePortalLocale } from "./PortalLocaleProvider";

type ChildOption = { id: string; name: string; admissionNumber: string };
type FeeLedger = {
  currency: string;
  totals: { totalOutstandingMinor: string; totalOverdueMinor: string };
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    dueDate: string;
    paidMinor: string;
    derivedStatus: string;
    outstandingMinor: string;
  }>;
  payments: Array<{
    id: string;
    status: string;
    method: string;
    amountMinor: string;
    verifiedAt: string | null;
    receipt: { id: string; receiptNumber: string } | null;
  }>;
  onlinePaymentOrders: Array<{ id: string; provider: string; providerOrderId: string | null; providerPaymentId: string | null; amountMinor: string; currency: string; status: string; createdAt: string; expiresAt: string }>;
  onlinePaymentProviders: Array<"RAZORPAY" | "CASHFREE">;
};

type CheckoutResponse = {
  id: string; amountMinor: string; currency: string;
  checkout: { provider: "RAZORPAY" | "CASHFREE"; mode: "sandbox" | "production"; providerOrderId: string; checkoutSessionId: string | null; checkoutKey: string | null };
};

declare global {
  interface Window {
    Cashfree?: (options: { mode: "sandbox" | "production" }) => { checkout: (options: { paymentSessionId: string; redirectTarget: "_self" }) => Promise<unknown> };
  }
}

function formatMinorUnits(currency: string, value: string, locale: string) {
  if (!/^-?\d+$/.test(value)) return currency + " unavailable";
  const minor = BigInt(value);
  return (
    currency + " " + (minor / 100n).toLocaleString(locale) + "." + (minor % 100n).toString().padStart(2, "0")
  );
}

export function ParentFinanceCenter({ students: children, cashfreeProviderOrderId }: { students: ChildOption[]; cashfreeProviderOrderId?: string }) {
  const { t, locale } = usePortalLocale();
  const { activeChildId, setActiveChildId } = useParentContext();
  const selectedStudentId = children.some((item) => item.id === activeChildId) ? activeChildId! : "";
  const selectedStudentIdRef = useRef(selectedStudentId);
  useLayoutEffect(() => {
    selectedStudentIdRef.current = selectedStudentId;
  }, [selectedStudentId]);
  const [ledgerState, setLedgerState] = useState<{ studentId: string; data: FeeLedger } | null>(null);
  const [loading, setLoading] = useState(Boolean(selectedStudentId));
  const [error, setError] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<"RAZORPAY" | "CASHFREE">("RAZORPAY");
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const ledger = ledgerState?.studentId === selectedStudentId ? ledgerState.data : null;
  const child = children.find((item) => item.id === selectedStudentId);
  const showChildSelector =
    children.length > 1 ||
    (children.length === 1 && Boolean(activeChildId) && activeChildId !== children[0]?.id);

  useEffect(() => {
    const controller = new AbortController();
    if (!selectedStudentId) {
      void Promise.resolve().then(() => {
        if (controller.signal.aborted) return;
        setLedgerState(null);
        setError(null);
        setNotice(null);
        setLoading(false);
      });
      return () => controller.abort();
    }
    void Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      setLoading(true);
      setError(null);
      setLedgerState(null);
    });
    void portalApi
      .get<FeeLedger>(
        "/api/v1/school/fees/students/" + encodeURIComponent(selectedStudentId) + "/ledger",
        { signal: controller.signal },
      )
      .then((data) => {
        if (!controller.signal.aborted) {
          setLedgerState({ studentId: selectedStudentId, data });
        }
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : "Fee information could not be loaded.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [selectedStudentId]);

  useEffect(() => {
    if (!cashfreeProviderOrderId) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setError(null);
      setNotice("Checking payment status with Cashfree…");
    });
    void portalApi.post<{ status: string }>("/api/v1/school/payments/verify", { provider: "CASHFREE", providerOrderId: cashfreeProviderOrderId })
      .then(async (result) => {
        if (!active) return;
        setNotice(result.status === "CAPTURED" ? "Payment verified and recorded." : result.status === "PENDING" ? "Cashfree has not confirmed this payment yet. Transaction history will update after confirmation." : `Payment status: ${result.status.replaceAll("_", " ")}.`);
        if (selectedStudentId) {
          const verifiedStudentId = selectedStudentId;
          const refreshed = await portalApi.get<FeeLedger>(
            "/api/v1/school/fees/students/" + encodeURIComponent(verifiedStudentId) + "/ledger",
          );
          if (active && selectedStudentIdRef.current === verifiedStudentId) {
            setLedgerState({ studentId: verifiedStudentId, data: refreshed });
          }
        }
      })
      .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Payment status could not be checked."); });
    return () => { active = false; };
  }, [cashfreeProviderOrderId, selectedStudentId]);

  useEffect(() => {
    if (ledger?.onlinePaymentProviders.length && !ledger.onlinePaymentProviders.includes(selectedProvider)) {
      void Promise.resolve().then(() =>
        setSelectedProvider(ledger.onlinePaymentProviders[0]),
      );
    }
  }, [ledger, selectedProvider]);

  async function loadProviderScript(provider: "RAZORPAY" | "CASHFREE") {
    const src = provider === "RAZORPAY" ? "https://checkout.razorpay.com/v1/checkout.js" : "https://sdk.cashfree.com/js/v3/cashfree.js";
    const present = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (present?.dataset.loaded === "true") return;
    await new Promise<void>((resolve, reject) => {
      const script = present ?? document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = () => { script.dataset.loaded = "true"; resolve(); };
      script.onerror = () => reject(new Error("Payment checkout could not be loaded. Check your connection and retry."));
      if (!present) document.head.appendChild(script);
    });
  }

  async function beginCheckout(invoiceId: string) {
    if (!selectedProvider) return;
    const checkoutStudentId = selectedStudentId;
    let razorpayModalOpen = false;
    setPayingInvoiceId(invoiceId); setError(null); setNotice(null);
    try {
      const result = await portalApi.post<{ order: CheckoutResponse }>("/api/v1/school/payments/checkout", {
        studentId: checkoutStudentId,
        invoiceId,
        provider: selectedProvider,
        idempotencyKey: crypto.randomUUID(),
      });
      const order = result.order;
      await loadProviderScript(order.checkout.provider);
      if (order.checkout.provider === "RAZORPAY") {
        if (!window.Razorpay || !order.checkout.checkoutKey) throw new Error("Razorpay checkout is unavailable.");
        const checkout = new window.Razorpay({
          key: order.checkout.checkoutKey,
          amount: Number(order.amountMinor),
          currency: order.currency,
          name: "School fee payment",
          description: invoiceId,
          order_id: order.checkout.providerOrderId,
          handler: async (result: RazorpayCheckoutResult) => {
            try {
              if (!result.razorpay_order_id || !result.razorpay_payment_id || !result.razorpay_signature) {
                throw new Error("Razorpay returned an incomplete payment confirmation.");
              }
              const verification = await portalApi.post<{ status: string }>("/api/v1/school/payments/verify", {
                orderId: order.id,
                provider: "RAZORPAY",
                providerOrderId: result.razorpay_order_id,
                providerPaymentId: result.razorpay_payment_id,
                signature: result.razorpay_signature,
              });
              setNotice(verification.status === "CAPTURED" ? "Payment verified and recorded." : "Payment submitted; confirmation is pending from the payment provider.");
              const refreshed = await portalApi.get<FeeLedger>(
                "/api/v1/school/fees/students/" + encodeURIComponent(checkoutStudentId) + "/ledger",
              );
              if (selectedStudentIdRef.current === checkoutStudentId) {
                setLedgerState({ studentId: checkoutStudentId, data: refreshed });
              }
            } catch (cause: unknown) { setError(cause instanceof Error ? t(cause.message) : t("Payment verification is pending. Contact the school only after checking transaction history.")); }
            finally { setPayingInvoiceId(null); }
          },
          modal: { ondismiss: () => { setPayingInvoiceId(null); setNotice(t("Checkout closed. Any completed payment will appear after provider verification.")); } },
        });
        checkout.open();
        razorpayModalOpen = true;
      } else {
        if (!window.Cashfree || !order.checkout.checkoutSessionId) throw new Error("Cashfree checkout session is unavailable.");
        const cashfree = window.Cashfree({ mode: order.checkout.mode });
        await cashfree.checkout({ paymentSessionId: order.checkout.checkoutSessionId, redirectTarget: "_self" });
      }
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Checkout could not be started.");
    } finally { if (!razorpayModalOpen) setPayingInvoiceId(null); }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{child ? child.name + " · " + t("Fees and receipts") : t("Fees and receipts")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {showChildSelector ? (
          <label className="grid max-w-md gap-1 text-sm">
            {t("Child")}
            <select
              aria-label="Fees child"
              value={selectedStudentId}
              onChange={(event) => {
                const nextStudentId = event.currentTarget.value;
                selectedStudentIdRef.current = nextStudentId;
                if (nextStudentId) setActiveChildId(nextStudentId);
              }}
              className="border-input bg-background min-h-10 rounded-md border px-3"
            >
              {!selectedStudentId ? <option value="">{t("Choose a child")}</option> : null}
              {children.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.admissionNumber}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {!selectedStudentId && children.length > 0 ? (
          <p role="status" className="text-muted-foreground text-sm">
            {t("Select a child with fee access to view fees.")}
          </p>
        ) : null}
        {loading || (Boolean(selectedStudentId) && !ledger && !error) ? (
          <p role="status" className="text-muted-foreground text-sm">
            {t("Loading authorized fee ledger…")}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive text-sm">
            {t(error)}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="text-muted-foreground text-sm">
            {t(notice)}
          </p>
        ) : null}
        {ledger ? (
          <>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border p-3">
                <dt className="text-muted-foreground text-sm">{t("Outstanding")}</dt>
                <dd className="text-lg font-semibold">
                  {formatMinorUnits(ledger.currency, ledger.totals.totalOutstandingMinor, locale)}
                </dd>
              </div>
              <div className="rounded-md border p-3">
                <dt className="text-muted-foreground text-sm">{t("Overdue")}</dt>
                <dd className="text-lg font-semibold">
                  {formatMinorUnits(ledger.currency, ledger.totals.totalOverdueMinor, locale)}
                </dd>
              </div>
            </dl>
            <section aria-labelledby="parent-invoices-title" className="space-y-2">
              <h2 id="parent-invoices-title" className="font-medium">{t("Invoices")}</h2>
              {ledger.invoices.filter(
                (invoice) => !["CANCELLED", "DRAFT"].includes(invoice.derivedStatus),
              ).length === 0 ? (
                <p className="text-muted-foreground text-sm">{t("No issued invoices are available.")}</p>
              ) : (
                <ul className="divide-border divide-y">
                  {ledger.invoices
                    .filter((invoice) => !["CANCELLED", "DRAFT"].includes(invoice.derivedStatus))
                    .map((invoice) => (
                      <li
                        key={invoice.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium">
                            {invoice.invoiceNumber} · {t(invoice.derivedStatus.replaceAll("_", " "))}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            {t("Due")} {new Date(invoice.dueDate).toLocaleDateString(locale)} · {t("Paid")}{" "}
                            {formatMinorUnits(ledger.currency, invoice.paidMinor, locale)}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 text-right">
                          <p>{formatMinorUnits(ledger.currency, invoice.outstandingMinor, locale)} {t("due")}</p>
                          {invoice.outstandingMinor !== "0" && ledger.onlinePaymentProviders.length > 0 ? (
                            <Button type="button" size="sm" disabled={payingInvoiceId !== null} onClick={() => void beginCheckout(invoice.id)}>
                              {payingInvoiceId === invoice.id ? t("Opening…") : t("Pay online")}
                            </Button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                </ul>
              )}
              {ledger.onlinePaymentProviders.length > 0 ? (
                <label className="flex items-center gap-2 text-sm">{t("Payment provider")}
                  <select value={selectedProvider} onChange={(event) => setSelectedProvider(event.currentTarget.value as "RAZORPAY" | "CASHFREE")} className="border-input bg-background min-h-9 rounded-md border px-2">
                    {ledger.onlinePaymentProviders.map((provider) => <option key={provider} value={provider}>{provider === "RAZORPAY" ? "Razorpay" : "Cashfree"}</option>)}
                  </select>
                </label>
              ) : <p className="text-muted-foreground text-sm">{t("Online checkout is not enabled by the school yet.")}</p>}
            </section>
            <section aria-labelledby="online-payment-history-title" className="space-y-2">
              <h2 id="online-payment-history-title" className="font-medium">{t("Online transaction history")}</h2>
              {ledger.onlinePaymentOrders.length === 0 ? <p className="text-muted-foreground text-sm">{t("No online checkout attempts have been recorded.")}</p> : <ul className="divide-border divide-y">{ledger.onlinePaymentOrders.map((order) => <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span>{order.provider} · {formatMinorUnits(order.currency, order.amountMinor, locale)} · <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleString(locale)}</time></span><span className="font-medium">{t(order.status.replaceAll("_", " "))}</span></li>)}</ul>}
            </section>
            <section aria-labelledby="parent-receipts-title" className="space-y-2">
              <h2 id="parent-receipts-title" className="font-medium">{t("Verified payments and receipts")}</h2>
              {ledger.payments.filter((payment) => payment.status === "VERIFIED").length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  {t("No verified payments are recorded for this child.")}
                </p>
              ) : (
                <ul className="divide-border divide-y">
                  {ledger.payments
                    .filter((payment) => payment.status === "VERIFIED")
                    .map((payment) => (
                      <li
                        key={payment.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium">
                            {formatMinorUnits(ledger.currency, payment.amountMinor, locale)} ·{" "}
                            {t(payment.method.replaceAll("_", " "))}
                          </p>
                          <p className="text-muted-foreground text-xs">
                            {payment.verifiedAt ? (
                              <time dateTime={payment.verifiedAt}>
                                {new Date(payment.verifiedAt).toLocaleDateString(locale)}
                              </time>
                            ) : (
                              t("Verified")
                            )}
                            {payment.receipt ? " · " + payment.receipt.receiptNumber : ""}
                          </p>
                        </div>
                        {payment.receipt ? (
                          <a
                            className="focus-visible:ring-ring inline-flex min-h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
                            href={
                              "/api/v1/school/fees/receipts/" +
                              encodeURIComponent(payment.receipt.id) +
                              "/pdf"
                            }
                          >
                            <Download aria-hidden="true" className="size-4" /> {t("Receipt")}
                          </a>
                        ) : null}
                      </li>
                    ))}
                </ul>
              )}
            </section>
          </>
        ) : null}
        {!loading && !error && !selectedStudentId && children.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            {t("No verified child relationship currently grants fee access.")}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
