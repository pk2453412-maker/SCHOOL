"use client";

import React, { useEffect, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, InlineAlert } from "@arclivo/ui";
import { KpiCard } from "./AnalyticsPrimitives";

export function PlatformAnalyticsSection({
  view,
}: {
  view: "OVERVIEW" | "SUBSCRIPTIONS" | "REVENUE" | "SCHOOL_USAGE" | "INFRASTRUCTURE";
}) {
  const [data, setData] = useState<{
    saasBilling?: {
      subscriptions?: Array<{ status: string; count: number }>;
      invoices?: Array<{ status: string; currency: string; count: number; totalMinor: string; paidMinor: string }>;
      payments?: Array<{ status: string; currency: string; count: number; amountMinor: string }>;
    };
    analyticsPlatformUsage?: {
      activeSchoolsUsingBi: number;
      totalQueriesExecuted: number;
      totalReportsExported: number;
      totalScheduledRuns: number;
      totalExportBytes: string;
    };
  } | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    fetch("/api/v1/platform/analytics")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j?.error?.message ?? "Forbidden");
        setData(j.data);
      })
      .catch((e) => setErr((e as Error).message));
  }, []);

  if (err) return <InlineAlert variant="destructive">{err}</InlineAlert>;

  const bi = data?.analyticsPlatformUsage;
  return (
    <div className="space-y-4">
      <InlineAlert variant="info">
        Strict Financial Isolation: ArclivoLabs SaaS billing metrics read exclusively from `school_subscriptions`, `billing_invoices`, and `billing_payments`. School student fee ledgers and student PII are strictly excluded.
      </InlineAlert>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Schools Running BI" value={bi?.activeSchoolsUsingBi ?? 0} subtitle={`Scope: ${view}`} freshnessMode="LIVE_QUERY" />
        <KpiCard title="Total BI Queries" value={bi?.totalQueriesExecuted ?? 0} subtitle="Parameterized executions" freshnessMode="LIVE_QUERY" />
        <KpiCard title="Generated Exports" value={bi?.totalReportsExported ?? 0} subtitle="CSV / XLSX / PDF" freshnessMode="LIVE_QUERY" />
        <KpiCard title="Scheduled Jobs" value={bi?.totalScheduledRuns ?? 0} subtitle="BullMQ durable runs" freshnessMode="LIVE_QUERY" />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">Subscription Lifecycle Breakdown</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(data?.saasBilling?.subscriptions ?? []).map((s) => (
              <div key={s.status} className="flex items-center justify-between rounded border px-3 py-2">
                <span>{s.status}</span>
                <Badge>{s.count}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-sm">SaaS Verified Billing Payments (Platform-Only)</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs">
            {(data?.saasBilling?.payments ?? []).map((p, i) => (
              <div key={i} className="flex items-center justify-between rounded border px-3 py-2">
                <span>{p.status} ({p.currency})</span>
                <span className="font-mono font-semibold">{(Number(p.amountMinor) / 100).toLocaleString("en-IN")}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
