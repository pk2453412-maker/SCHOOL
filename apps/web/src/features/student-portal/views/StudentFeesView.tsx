"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MessageSquareText } from "lucide-react";
import { portalApi } from "@arclivo/api-client";
import { formatShortDate } from "../student-portal-config";
import {
  StatusIndicator,
  StudentEmptyState,
  StudentErrorState,
  StudentMetric,
  StudentPageHeader,
  StudentSection,
  StudentSkeleton,
  useStudentT,
} from "../StudentPrimitives";

interface FeesPayload {
  allowedByPolicy: boolean;
  reason: string | null;
  currency: string;
  outstandingMinor: number;
  invoices: Array<{
    id: string;
    invoiceNumber: string;
    billingPeriodKey: string;
    currency: string;
    dueDate: string;
    totalMinor: number;
    paidMinor: number;
    balanceMinor: number;
    status: string;
  }>;
  payments?: Array<{
    id: string;
    amountMinor: number;
    currency: string;
    method: string;
    status: string;
    claimedAt: string;
  }>;
  receipts: Array<{
    id: string;
    receiptNumber: string;
    issuedAt: string;
    hasPdf: boolean;
  }>;
}

function formatMoney(minor: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 0,
    }).format(minor / 100);
  } catch {
    return `${currency} ${(minor / 100).toFixed(0)}`;
  }
}

export function StudentFeesView() {
  const { t, locale } = useStudentT();
  const [data, setData] = useState<FeesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const payload = await portalApi.get<FeesPayload>(
        "/api/v1/school/self-service/student/fees",
        { signal },
      );
      setData(payload);
    } catch (cause) {
      if (signal?.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load fee details.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal);
    });
    return () => controller.abort();
  }, [load]);

  return (
    <div className="space-y-5">
      <StudentPageHeader
        title={t("Fees & Receipts")}
        subtitle="Read-only fee ledger, verified payments, and issued receipts based on school policy."
        action={
          <Link
            href="/portal/account/requests"
            className="inline-flex min-h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium text-foreground hover:bg-muted"
          >
            <MessageSquareText className="size-3.5 text-muted-foreground" aria-hidden="true" />
            Fee enquiry
          </Link>
        }
      />

      {loading ? (
        <div data-slot="surface" className="rounded-[10px] border border-border bg-card p-5">
          <StudentSkeleton rows={4} />
        </div>
      ) : error ? (
        <StudentErrorState message={error} onRetry={() => void load()} />
      ) : !data?.allowedByPolicy ? (
        <StudentSection title="Restricted by school policy">
          <StudentEmptyState
            title="Fee visibility is managed by guardians"
            description={
              data?.reason ??
              "Your school restricts financial details and payments to verified parent/guardian accounts."
            }
          />
        </StudentSection>
      ) : (
        <>
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <StudentMetric
              label="Outstanding balance"
              value={formatMoney(data.outstandingMinor, data.currency)}
              meta={data.outstandingMinor === 0 ? "No pending dues" : "Pending invoices"}
              tone={data.outstandingMinor > 0 ? "warning" : "success"}
            />
            <StudentMetric
              label="Issued invoices"
              value={data.invoices.length}
              meta="Current records"
            />
            <StudentMetric
              label="Official receipts"
              value={data.receipts.length}
              meta="Verified payments"
            />
          </section>

          <StudentSection title="Invoices">
            {data.invoices.length === 0 ? (
              <StudentEmptyState title="No invoices issued" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-muted-foreground">
                      <th className="pb-2 font-medium">Invoice</th>
                      <th className="pb-2 font-medium">Due date</th>
                      <th className="pb-2 text-right font-medium">Total</th>
                      <th className="pb-2 text-right font-medium">Balance</th>
                      <th className="pb-2 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2.5 font-medium text-foreground">{inv.invoiceNumber}</td>
                        <td className="tabular-nums py-2.5 text-muted-foreground">
                          {formatShortDate(inv.dueDate, locale)}
                        </td>
                        <td className="tabular-nums py-2.5 text-right text-foreground">
                          {formatMoney(inv.totalMinor, inv.currency)}
                        </td>
                        <td className="tabular-nums py-2.5 text-right text-foreground">
                          {formatMoney(inv.balanceMinor, inv.currency)}
                        </td>
                        <td className="py-2.5 text-right">
                          <StatusIndicator
                            label={inv.status.replaceAll("_", " ").toLowerCase()}
                            tone={
                              inv.status === "PAID"
                                ? "success"
                                : inv.balanceMinor > 0
                                  ? "warning"
                                  : "neutral"
                            }
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </StudentSection>

          <div className="grid gap-5 lg:grid-cols-2">
            <StudentSection title="Payment history">
              {!data.payments?.length ? (
                <StudentEmptyState title="No payments recorded yet" />
              ) : (
                <ul className="divide-y divide-border">
                  {data.payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm">
                      <div>
                        <p className="tabular-nums font-medium text-foreground">
                          {formatMoney(p.amountMinor, p.currency)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {p.method.replaceAll("_", " ")} · {formatShortDate(p.claimedAt, locale)}
                        </p>
                      </div>
                      <StatusIndicator
                        label={p.status.replaceAll("_", " ").toLowerCase()}
                        tone={p.status === "VERIFIED" || p.status === "CAPTURED" ? "success" : "warning"}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </StudentSection>

            <StudentSection title="Official receipts">
              {data.receipts.length === 0 ? (
                <StudentEmptyState title="No receipts issued yet" />
              ) : (
                <ul className="divide-y divide-border">
                  {data.receipts.map((rc) => (
                    <li key={rc.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm">
                      <div>
                        <p className="font-medium text-foreground">Receipt #{rc.receiptNumber}</p>
                        <p className="text-xs text-muted-foreground">
                          Issued {formatShortDate(rc.issuedAt, locale)}
                        </p>
                      </div>
                      <StatusIndicator
                        label={rc.hasPdf ? "Issued" : "Pending PDF"}
                        tone={rc.hasPdf ? "success" : "neutral"}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </StudentSection>
          </div>
        </>
      )}
    </div>
  );
}
