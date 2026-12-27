"use client";
import {
  orderState,
  payableInvoice,
  paymentInput,
  paymentMinor,
  paymentNotice,
  schoolDateTime,
} from "@arclivo/portal-core";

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
  totals: {
    totalInvoicedMinor?: string;
    totalCollectedMinor?: string;
    totalOutstandingMinor: string;
    totalOverdueMinor: string;
  };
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
    receipt: { cancelledAt?: string | null; id: string; receiptNumber: string } | null;
  }>;
  onlinePaymentOrders: Array<{
    id: string;
    provider: string;
    providerOrderId: string | null;
    providerPaymentId: string | null;
    amountMinor: string;
    currency: string;
    status: string;
    createdAt: string;
    expiresAt: string;
  }>;
  onlinePaymentProviders: Array<"RAZORPAY" | "CASHFREE">;
};

type CheckoutResponse = {
  id: string;
  amountMinor: string;
  currency: string;
  checkout: {
    localSandboxSimulation?: boolean;
    provider: "RAZORPAY" | "CASHFREE";
    mode: "sandbox" | "production";
    providerOrderId: string;
    checkoutSessionId: string | null;
    checkoutKey: string | null;
  };
};

declare global {
  interface Window {
    Cashfree?: (options: { mode: "sandbox" | "production" }) => {
      checkout: (options: {
        paymentSessionId: string;
        redirectTarget: "_self";
      }) => Promise<unknown>;
    };
  }
}

function formatMinorUnits(currency: string, value: string, locale: string) {
  if (!/^-?\d+$/.test(value)) return currency + " unavailable";
  const minor = BigInt(value);
  const abs = minor < 0n ? -minor : minor;
  return (
    currency +
    " " +
    (minor < 0n ? "-" : "") +
    (abs / 100n).toLocaleString(locale) +
    "." +
    (abs % 100n).toString().padStart(2, "0")
  );
}

export function ParentFinanceCenter({
  students: children,
  cashfreeProviderOrderId,
  resumeOrderId,
  paymentsFirst = false,
}: {
  students: ChildOption[];
  cashfreeProviderOrderId?: string;
  resumeOrderId?: string;
  paymentsFirst?: boolean;
}) {
  const { t, locale } = usePortalLocale();
  const { activeChildId, setActiveChildId, parentContext } = useParentContext();
  const selectedStudentId = children.some((item) => item.id === activeChildId)
    ? activeChildId!
    : "";
  const selectedStudentIdRef = useRef(selectedStudentId);
  useLayoutEffect(() => {
    selectedStudentIdRef.current = selectedStudentId;
    return () => {
      selectedStudentIdRef.current = "";
    };
  }, [selectedStudentId]);
  const [ledgerState, setLedgerState] = useState<{ studentId: string; data: FeeLedger } | null>(
    null,
  );
  const [loading, setLoading] = useState(Boolean(selectedStudentId));
  const [error, setError] = useState<string | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<"RAZORPAY" | "CASHFREE">("RAZORPAY");
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [view, setView] = useState<"overview" | "structure" | "receipts">(
    paymentsFirst ? "receipts" : "overview",
  );
  const [checking, setChecking] = useState(false);
  const [review, setReview] = useState<{ invoiceId: string; amount: string } | null>(null);
  const [version, refresh] = useState(0);
  const [sandbox, setSandbox] = useState<string | null>(null);
  const checkoutLock = useRef(false);
  const attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const timezone = parentContext?.schoolTimezone ?? "Asia/Kolkata";
  const ledger = ledgerState?.studentId === selectedStudentId ? ledgerState.data : null;
  const order = ledger?.onlinePaymentOrders.find((item) =>
    cashfreeProviderOrderId
      ? item.provider === "CASHFREE" && item.providerOrderId === cashfreeProviderOrderId
      : item.id === resumeOrderId,
  );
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
      setReview(null);
      setSandbox(null);
      setChecking(false);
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
  }, [selectedStudentId, version]);

  const [checkVersion, checkAgain] = useState(0);
  const checked = useRef("");
  const [returnState, setReturnState] = useState<{ id: string; status: string } | null>(null);
  const returnId =
    cashfreeProviderOrderId && order && orderState(order) === "CREATED" ? order.id : null;
  useEffect(() => {
    if (!returnId || !cashfreeProviderOrderId) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active || checked.current === returnId + ":" + checkVersion) return;
      checked.current = returnId + ":" + checkVersion;
      setChecking(true);
      setError(null);
      setNotice("Checking payment status with Cashfree…");
      try {
        const result = await portalApi.post<{ status: string }>("/api/v1/school/payments/verify", {
          provider: "CASHFREE",
          providerOrderId: cashfreeProviderOrderId,
          orderId: returnId,
        });
        if (!active) return;
        setReturnState({ id: returnId, status: result.status });
        setNotice(null);
        if (
          result.status === "FAILED" ||
          result.status === "CAPTURED" ||
          result.status === "MISMATCH"
        )
          refresh((n) => n + 1);
      } catch (cause) {
        if (active) {
          setNotice(null);
          setError(cause instanceof Error ? cause.message : "Payment status could not be checked.");
        }
      } finally {
        if (active) setChecking(false);
      }
    });
    return () => {
      active = false;
    };
  }, [returnId, cashfreeProviderOrderId, checkVersion]);

  useEffect(() => {
    if (
      ledger?.onlinePaymentProviders.length &&
      !ledger.onlinePaymentProviders.includes(selectedProvider)
    ) {
      void Promise.resolve().then(() => setSelectedProvider(ledger.onlinePaymentProviders[0]));
    }
  }, [ledger, selectedProvider]);

  async function loadProviderScript(provider: "RAZORPAY" | "CASHFREE") {
    const src =
      provider === "RAZORPAY"
        ? "https://checkout.razorpay.com/v1/checkout.js"
        : "https://sdk.cashfree.com/js/v3/cashfree.js";
    const present = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (provider === "RAZORPAY" ? window.Razorpay : window.Cashfree) return;
    if (present?.dataset.loaded === "true") present.remove();
    await new Promise<void>((resolve, reject) => {
      const script = present?.isConnected ? present : document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = () => {
        script.dataset.loaded = "true";
        resolve();
      };
      script.onerror = () => {
        script.remove();
        reject(new Error("Payment checkout could not be loaded. Check your connection and retry."));
      };
      if (!script.isConnected) document.head.appendChild(script);
    });
  }

  async function beginCheckout(invoiceId: string, resume = false) {
    if (!ledger || !selectedStudentId || checkoutLock.current || checking) return;
    const invoice = ledger.invoices.find((i) => i.id === invoiceId);
    const amount =
      invoice && review && review.invoiceId === invoiceId
        ? paymentMinor(review.amount, invoice.outstandingMinor)
        : null;
    if (
      resume
        ? !order || order.id !== invoiceId || orderState(order) !== "CREATED"
        : !invoice ||
          !payableInvoice(invoice) ||
          !amount ||
          !ledger.onlinePaymentProviders.includes(selectedProvider)
    )
      return;
    const checkoutStudentId = selectedStudentId;
    const fingerprint = [checkoutStudentId, invoiceId, selectedProvider, amount].join("/");
    let razorpayModalOpen = false;
    checkoutLock.current = true;
    setPayingInvoiceId(invoiceId);
    setError(null);
    setNotice(null);
    try {
      if (attempt.current?.fingerprint !== fingerprint)
        attempt.current = { fingerprint, key: crypto.randomUUID() };
      const result = await portalApi.post<{ order: CheckoutResponse }>(
        "/api/v1/school/payments/checkout",
        resume
          ? { studentId: checkoutStudentId, resumeOrderId: invoiceId }
          : {
              studentId: checkoutStudentId,
              invoiceId,
              provider: selectedProvider,
              amountMinor: amount,
              idempotencyKey: attempt.current.key,
            },
      );
      if (selectedStudentIdRef.current !== checkoutStudentId) return;
      const order = result.order;
      if (
        (resume &&
          (order.id !== invoiceId ||
            String(order.amountMinor) !==
              String(
                ledger.onlinePaymentOrders.find((item) => item.id === invoiceId)?.amountMinor,
              ))) ||
        (!resume && String(order.amountMinor) !== amount)
      )
        throw new Error("Checkout reference changed.");
      if (order.checkout.localSandboxSimulation) {
        setSandbox(order.id);
        setReview(null);
        setNotice("Test checkout only. No real money will move.");
        return;
      }
      await loadProviderScript(order.checkout.provider);
      if (selectedStudentIdRef.current !== checkoutStudentId) return;
      if (order.checkout.provider === "RAZORPAY") {
        if (!window.Razorpay || !order.checkout.checkoutKey)
          throw new Error("Razorpay checkout is unavailable.");
        const checkout = new window.Razorpay({
          key: order.checkout.checkoutKey,
          amount: Number(order.amountMinor),
          currency: order.currency,
          name: "School fee payment",
          description: invoiceId,
          order_id: order.checkout.providerOrderId,
          handler: async (result: RazorpayCheckoutResult) => {
            try {
              if (
                !result.razorpay_order_id ||
                !result.razorpay_payment_id ||
                !result.razorpay_signature
              ) {
                throw new Error("Razorpay returned an incomplete payment confirmation.");
              }
              const verification = await portalApi.post<{ status: string }>(
                "/api/v1/school/payments/verify",
                {
                  orderId: order.id,
                  provider: "RAZORPAY",
                  providerOrderId: result.razorpay_order_id,
                  providerPaymentId: result.razorpay_payment_id,
                  signature: result.razorpay_signature,
                },
              );
              if (selectedStudentIdRef.current === checkoutStudentId) {
                setNotice(paymentNotice(verification.status));
                attempt.current = null;
                refresh((n) => n + 1);
              }
            } catch (cause: unknown) {
              setError(
                cause instanceof Error
                  ? t(cause.message)
                  : t(
                      "Payment verification is pending. Contact the school only after checking transaction history.",
                    ),
              );
            } finally {
              checkoutLock.current = false;
              setPayingInvoiceId(null);
            }
          },
          modal: {
            ondismiss: () => {
              checkoutLock.current = false;
              setPayingInvoiceId(null);
              setNotice(
                t(
                  "Checkout closed. Any completed payment will appear after provider verification.",
                ),
              );
            },
          },
        });
        checkout.open();
        razorpayModalOpen = true;
      } else {
        if (!window.Cashfree || !order.checkout.checkoutSessionId)
          throw new Error("Cashfree checkout session is unavailable.");
        const cashfree = window.Cashfree({ mode: order.checkout.mode });
        const response = (await cashfree.checkout({
          paymentSessionId: order.checkout.checkoutSessionId,
          redirectTarget: "_self",
        })) as { error?: unknown } | undefined;
        if (response?.error)
          throw new Error(
            "Cashfree could not open checkout. Check payment history before retrying.",
          );
      }
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Checkout could not be started.");
    } finally {
      if (!razorpayModalOpen) {
        checkoutLock.current = false;
        setPayingInvoiceId(null);
      }
    }
  }

  async function simulate(outcome: "SUCCEED" | "FAIL") {
    if (!sandbox || checkoutLock.current) return;
    checkoutLock.current = true;
    setPayingInvoiceId(sandbox);
    try {
      const result = await portalApi.post<{ status: string }>("/api/v1/school/payments/sandbox", {
        orderId: sandbox,
        outcome,
      });
      setNotice("Sandbox · " + paymentNotice(result.status));
      setSandbox(null);
      attempt.current = null;
      refresh((n) => n + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Test payment could not be checked.");
    } finally {
      checkoutLock.current = false;
      setPayingInvoiceId(null);
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {child ? child.name + " · " + t("Fees and receipts") : t("Fees and receipts")}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {showChildSelector ? (
          <label className="grid max-w-md gap-1 text-sm">
            {t("Child")}
            <select
              disabled={Boolean(payingInvoiceId) || checking}
              aria-label="Fees child"
              value={selectedStudentId}
              onChange={(event) => {
                const nextStudentId = event.currentTarget.value;
                setNotice(null);
                setError(null);
                setReview(null);
                setSandbox(null);
                setReturnState(null);
                attempt.current = null;
                checked.current = "";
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
            {t(error)}{" "}
            {!ledger && (
              <button type="button" className="underline" onClick={() => refresh((n) => n + 1)}>
                {t("Retry")}
              </button>
            )}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="text-muted-foreground text-sm">
            {t(notice)}
          </p>
        ) : null}
        {ledger ? (
          <>
            {(resumeOrderId || cashfreeProviderOrderId) && (
              <div className="bg-accent text-accent-foreground flex flex-wrap items-center justify-between gap-3 rounded-lg p-4 text-sm">
                {!order ? (
                  <span>
                    {t("Order unavailable for this child. Select the child used at checkout.")}
                  </span>
                ) : (
                  <>
                    <span>
                      {order.provider} ·{" "}
                      {formatMinorUnits(order.currency, order.amountMinor, locale)} ·{" "}
                      {t(
                        paymentNotice(
                          orderState(order) === "CREATED" && returnState?.id === order.id
                            ? returnState.status
                            : orderState(order),
                        ),
                      )}
                    </span>
                    {orderState(order) === "CREATED" && !sandbox && (
                      <Button
                        disabled={checking || Boolean(payingInvoiceId)}
                        onClick={() =>
                          cashfreeProviderOrderId
                            ? checkAgain((n) => n + 1)
                            : void beginCheckout(order.id, true)
                        }
                      >
                        {t(cashfreeProviderOrderId ? "Check status" : "Continue checkout")}
                      </Button>
                    )}
                  </>
                )}
              </div>
            )}
            {sandbox && (
              <div className="flex flex-wrap gap-2">
                <Button disabled={!!payingInvoiceId} onClick={() => void simulate("SUCCEED")}>
                  {t("Simulate paid")}
                </Button>
                <Button disabled={!!payingInvoiceId} onClick={() => void simulate("FAIL")}>
                  {t("Simulate failed")}
                </Button>
              </div>
            )}
            <div className="parent-academic-tabs" role="group" aria-label={t("Fees")}>
              {(
                [
                  ["overview", "Overview"],
                  ["structure", "Fee structure"],
                  ["receipts", "Payments & Receipts"],
                ] as const
              ).map(([key, label]) => (
                <button
                  type="button"
                  key={key}
                  aria-pressed={view === key}
                  onClick={() => setView(key)}
                >
                  {t(label)}
                </button>
              ))}
            </div>
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="bg-primary text-primary-foreground rounded-lg p-3">
                <dt className="text-sm">{t("Outstanding")}</dt>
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
              {(
                [
                  ["Invoiced", ledger.totals.totalInvoicedMinor],
                  ["Collected", ledger.totals.totalCollectedMinor],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="rounded-lg border p-3">
                  <dt className="text-muted-foreground text-sm">{t(label)}</dt>
                  <dd className="text-lg font-semibold">
                    {value != null ? formatMinorUnits(ledger.currency, value, locale) : "—"}
                  </dd>
                </div>
              ))}
            </dl>
            {view === "structure" && (
              <FeeStructure key={selectedStudentId} studentId={selectedStudentId} />
            )}
            {view === "overview" && (
              <section aria-labelledby="parent-invoices-title" className="space-y-2">
                <h2 id="parent-invoices-title" className="font-medium">
                  {t("Invoices")}
                </h2>
                {ledger.invoices.filter(
                  (invoice) => !["CANCELLED", "DRAFT"].includes(invoice.derivedStatus),
                ).length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    {t("No issued invoices are available.")}
                  </p>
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
                              {invoice.invoiceNumber} ·{" "}
                              {t(invoice.derivedStatus.replaceAll("_", " "))}
                            </p>
                            <p className="text-muted-foreground text-xs">
                              {t("Due")}{" "}
                              {new Date(invoice.dueDate).toLocaleDateString(locale, {
                                timeZone: "UTC",
                              })}{" "}
                              · {t("Paid")}{" "}
                              {formatMinorUnits(ledger.currency, invoice.paidMinor, locale)}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-right">
                            <p>
                              {formatMinorUnits(ledger.currency, invoice.outstandingMinor, locale)}{" "}
                              {t("due")}
                            </p>
                            {payableInvoice(invoice) &&
                            ledger.onlinePaymentProviders.length > 0 &&
                            !sandbox ? (
                              <Button
                                type="button"
                                size="sm"
                                disabled={payingInvoiceId !== null}
                                onClick={() =>
                                  setReview({
                                    invoiceId: invoice.id,
                                    amount: paymentInput(invoice.outstandingMinor),
                                  })
                                }
                              >
                                {payingInvoiceId === invoice.id ? t("Opening…") : t("Pay online")}
                              </Button>
                            ) : null}
                          </div>
                          {review?.invoiceId === invoice.id && (
                            <div className="bg-muted w-full rounded-lg p-3">
                              <div className="parent-academic-controls">
                                <label className="grid gap-1 text-xs">
                                  {t("Amount to Pay")} ({ledger.currency})
                                  <input
                                    inputMode="decimal"
                                    disabled={!!payingInvoiceId}
                                    value={review.amount}
                                    onChange={(e) =>
                                      setReview({ ...review, amount: e.target.value })
                                    }
                                  />
                                </label>
                                <Button
                                  type="button"
                                  disabled={
                                    checking ||
                                    !!payingInvoiceId ||
                                    !paymentMinor(review.amount, invoice.outstandingMinor)
                                  }
                                  onClick={() => void beginCheckout(invoice.id)}
                                >
                                  {t("Proceed to Pay")} · {selectedProvider}
                                </Button>
                                <button
                                  type="button"
                                  disabled={!!payingInvoiceId}
                                  onClick={() => setReview(null)}
                                >
                                  {t("Cancel")}
                                </button>
                              </div>
                              {!paymentMinor(review.amount, invoice.outstandingMinor) && (
                                <p role="alert" className="text-destructive pt-2 text-xs">
                                  {t(
                                    "Enter a positive amount within the balance, with up to two decimal places.",
                                  )}
                                </p>
                              )}
                            </div>
                          )}
                        </li>
                      ))}
                  </ul>
                )}
                {ledger.onlinePaymentProviders.length > 0 ? (
                  <label className="flex items-center gap-2 text-sm">
                    {t("Payment provider")}
                    <select
                      value={selectedProvider}
                      onChange={(event) =>
                        setSelectedProvider(event.currentTarget.value as "RAZORPAY" | "CASHFREE")
                      }
                      className="border-input bg-background min-h-9 rounded-md border px-2"
                    >
                      {ledger.onlinePaymentProviders.map((provider) => (
                        <option key={provider} value={provider}>
                          {provider === "RAZORPAY" ? "Razorpay" : "Cashfree"}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    {t("Online checkout is not enabled by the school yet.")}
                  </p>
                )}
              </section>
            )}
            {view === "receipts" && (
              <section aria-labelledby="online-payment-history-title" className="space-y-2">
                <h2 id="online-payment-history-title" className="font-medium">
                  {t("Online transaction history")}
                </h2>
                {ledger.onlinePaymentOrders.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    {t("No online checkout attempts have been recorded.")}
                  </p>
                ) : (
                  <ul className="divide-border divide-y">
                    {ledger.onlinePaymentOrders.map((order) => (
                      <li
                        key={order.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                      >
                        <span>
                          {order.provider} ·{" "}
                          {formatMinorUnits(order.currency, order.amountMinor, locale)} ·{" "}
                          <time dateTime={order.createdAt}>
                            {schoolDateTime(order.createdAt, timezone, locale)}
                          </time>
                        </span>
                        <span className="font-medium">
                          {t(orderState(order).replaceAll("_", " "))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
            {view !== "structure" && (
              <section aria-labelledby="parent-receipts-title" className="space-y-2">
                <h2 id="parent-receipts-title" className="font-medium">
                  {t("Verified payments and receipts")}
                </h2>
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
                                  {schoolDateTime(payment.verifiedAt, timezone, locale)}
                                </time>
                              ) : (
                                t("Verified")
                              )}
                              {payment.receipt && !payment.receipt.cancelledAt
                                ? " · " + payment.receipt.receiptNumber
                                : ""}
                            </p>
                          </div>
                          {payment.receipt && !payment.receipt.cancelledAt ? (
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
            )}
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
type Structure = {
  assignments: Array<{
    id: string;
    structureName: string;
    currency: string;
    items: Array<{ id: string; categoryName: string; amountMinor: string; optional: boolean }>;
    installments: Array<{ id: string; label: string; dueDate: string; amountMinor: string }>;
  }>;
  concessions: Array<{ id: string; name: string }>;
};
function FeeStructure({ studentId }: { studentId: string }) {
  const { t, locale } = usePortalLocale();
  const [data, setData] = useState<Structure | null>(null);
  const [error, setError] = useState(false);
  const [version, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    portalApi
      .get<Structure>(
        "/api/v1/school/self-service/parent/fees/structure?studentId=" +
          encodeURIComponent(studentId),
        { signal: controller.signal },
      )
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [studentId, version]);
  if (error)
    return (
      <p role="alert">
        {t("Could not load fee structure.")}{" "}
        <button
          className="underline"
          onClick={() => {
            setError(false);
            retry((n) => n + 1);
          }}
        >
          {t("Retry")}
        </button>
      </p>
    );
  if (!data) return <p role="status">{t("Loading fee structure…")}</p>;
  return (
    <div className="space-y-4 text-sm">
      {!data.assignments.length && <p>{t("No fee structure assigned.")}</p>}
      {data.assignments.map((a) => (
        <section key={a.id} className="space-y-3">
          <h2 className="font-semibold">{a.structureName}</h2>
          <ul className="divide-border divide-y">
            {a.items.map((item) => (
              <li key={item.id} className="flex justify-between gap-2 py-2">
                <span>
                  {item.categoryName}
                  {item.optional ? " · " + t("Optional") : ""}
                </span>
                <span>{formatMinorUnits(a.currency, item.amountMinor, locale)}</span>
              </li>
            ))}
          </ul>
          {!!a.installments.length && <h3 className="font-semibold">{t("Installments")}</h3>}
          {a.installments.map((i) => (
            <div className="flex flex-wrap justify-between gap-2" key={i.id}>
              <span>
                {i.label} · {i.dueDate}
              </span>
              <span>{formatMinorUnits(a.currency, i.amountMinor, locale)}</span>
            </div>
          ))}
        </section>
      ))}
      {data.concessions.map((c) => (
        <p key={c.id}>
          {t("Concession")} · {c.name}
        </p>
      ))}
    </div>
  );
}
