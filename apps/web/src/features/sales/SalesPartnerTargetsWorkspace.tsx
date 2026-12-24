"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import { Badge, Card, CardContent, CardHeader, CardTitle, Input, PageSkeleton } from "@arclivo/ui";
import { SalesErrorBanner, salesApiFetch } from "./sales-ui-helpers";

interface TargetMetric { key: string; label: string; target: number; actual: number }
interface TargetProgress { partnerId: string; month: string; metrics: TargetMetric[] }

function currentMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: "Asia/Kolkata" }).formatToParts(new Date());
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}`;
}

export function SalesPartnerTargetsWorkspace() {
  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState<TargetProgress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try { setData(await salesApiFetch<TargetProgress>(`/api/v1/partner/targets?month=${encodeURIComponent(month)}`)); }
    catch (caught) { setError(caught); }
    finally { setLoading(false); }
  }, [month]);
  useEffect(() => { startTransition(() => { void load(); }); }, [load]);

  if (loading && !data) return <PageSkeleton />;
  return <div className="space-y-4">
    <SalesErrorBanner error={error} onRetry={() => void load()} />
    <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg border border-border bg-card p-4">
      <div><p className="text-sm text-muted-foreground">Monthly progress for</p><p className="font-mono font-semibold">{data?.partnerId ?? "Sales Partner"}</p></div>
      <label className="grid gap-1 text-sm"><span className="text-xs font-medium text-muted-foreground">Month</span><Input aria-label="Performance month" type="month" value={month} onChange={(event) => setMonth(event.target.value)} /></label>
    </div>
    <div className="grid gap-3 md:grid-cols-3">{(data?.metrics ?? []).map((metric) => {
      const assigned = metric.target > 0;
      const progress = assigned ? Math.min(100, Math.round(metric.actual / metric.target * 100)) : 0;
      return <Card key={metric.key}><CardHeader className="pb-2"><div className="flex items-start justify-between gap-2"><CardTitle className="text-base">{metric.label}</CardTitle><Badge variant={assigned && metric.actual >= metric.target ? "success" : "outline"}>{assigned ? `${progress}%` : "No target"}</Badge></div></CardHeader><CardContent className="space-y-3">
        <p className="text-2xl font-semibold tabular-nums">{metric.actual}<span className="text-sm font-normal text-muted-foreground">{assigned ? ` / ${metric.target}` : " recorded"}</span></p>
        {assigned ? <div aria-label={`${metric.label} target progress`} className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${progress}%` }} /></div> : <p className="text-sm text-muted-foreground">Admin has not assigned a target for this month.</p>}
      </CardContent></Card>;
    })}</div>
    <p className="text-xs text-muted-foreground">Progress counts partner-attributed leads, completed demos and school attribution records. Subscription collections and earnings are shown only after the Phase 5 financial ledger is implemented.</p>
  </div>;
}
