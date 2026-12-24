"use client";

import { startTransition, useCallback, useEffect, useState, type FormEvent } from "react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, PageSkeleton } from "@arclivo/ui";
import { SalesErrorBanner, salesApiFetch } from "./sales-ui-helpers";

interface TargetRow {
  partnerUserId: string; partnerId: string; displayName: string; territory: string;
  leadsTarget: number; completedDemosTarget: number; convertedSchoolsTarget: number;
}
interface TargetList { month: string; items: TargetRow[] }

function currentMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", timeZone: "Asia/Kolkata" }).formatToParts(new Date());
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}`;
}

export function SalesPartnerTargetsAdminWorkspace() {
  const [month, setMonth] = useState(currentMonth);
  const [data, setData] = useState<TargetList | null>(null);
  const [partnerUserId, setPartnerUserId] = useState("");
  const [leadsTarget, setLeadsTarget] = useState("0");
  const [completedDemosTarget, setCompletedDemosTarget] = useState("0");
  const [convertedSchoolsTarget, setConvertedSchoolsTarget] = useState("0");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const result = await salesApiFetch<TargetList>(`/api/v1/platform/sales/partner-targets?month=${encodeURIComponent(month)}`);
      setData(result);
      setPartnerUserId((selected) => result.items.some((item) => item.partnerUserId === selected) ? selected : result.items[0]?.partnerUserId ?? "");
    } catch (caught) { setError(caught); }
    finally { setLoading(false); }
  }, [month]);
  useEffect(() => { startTransition(() => { void load(); }); }, [load]);

  useEffect(() => {
    startTransition(() => {
      const selected = data?.items.find((item) => item.partnerUserId === partnerUserId);
      if (!selected) return;
      setLeadsTarget(String(selected.leadsTarget));
      setCompletedDemosTarget(String(selected.completedDemosTarget));
      setConvertedSchoolsTarget(String(selected.convertedSchoolsTarget));
    });
  }, [data, partnerUserId]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(null); setMessage("");
    try {
      await salesApiFetch("/api/v1/platform/sales/partner-targets", { method: "POST", body: JSON.stringify({
        partnerUserId, month, leadsTarget: Number(leadsTarget), completedDemosTarget: Number(completedDemosTarget), convertedSchoolsTarget: Number(convertedSchoolsTarget),
      }) });
      setMessage("Monthly targets saved."); await load();
    } catch (caught) { setError(caught); }
    finally { setSaving(false); }
  }

  if (loading && !data) return <PageSkeleton />;
  const selected = data?.items.find((item) => item.partnerUserId === partnerUserId);
  return <div className="space-y-4">
    <SalesErrorBanner error={error} onRetry={() => void load()} />
    {message && <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">{message}</p>}
    <Card><CardHeader><CardTitle>Assign monthly targets</CardTitle></CardHeader><CardContent>
      {!data?.items.length ? <p className="text-sm text-muted-foreground">No active Sales Partners are available for target assignment.</p> : <form onSubmit={save} className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <div className="space-y-1.5"><Label htmlFor="partner-target-month">Month</Label><Input id="partner-target-month" type="month" value={month} onChange={(event) => setMonth(event.target.value)} required /></div>
        <div className="space-y-1.5"><Label htmlFor="partner-target-person">Sales Partner</Label><select id="partner-target-person" value={partnerUserId} onChange={(event) => setPartnerUserId(event.target.value)} className="min-h-10 w-full rounded-md border border-input bg-background px-3 text-sm">{data.items.map((item) => <option key={item.partnerUserId} value={item.partnerUserId}>{item.partnerId} · {item.displayName}</option>)}</select></div>
        {([["Leads added", leadsTarget, setLeadsTarget], ["Completed demos", completedDemosTarget, setCompletedDemosTarget], ["Converted schools", convertedSchoolsTarget, setConvertedSchoolsTarget]] as const).map(([label, value, update]) => <div key={label} className="space-y-1.5"><Label htmlFor={`target-${label}`}>{label} target</Label><Input id={`target-${label}`} type="number" min={0} max={1_000_000} step={1} value={value} onChange={(event) => update(event.target.value)} required /></div>)}
        <div className="flex items-end"><Button type="submit" loading={saving} disabled={!selected}>Save targets</Button></div>
      </form>}
    </CardContent></Card>
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{(data?.items ?? []).map((item) => <Card key={item.partnerUserId}>
      <CardHeader className="pb-3"><div className="flex items-start justify-between gap-3"><div><CardTitle className="text-base">{item.displayName}</CardTitle><p className="mt-1 font-mono text-xs text-muted-foreground">{item.partnerId}</p><p className="mt-1 text-xs text-muted-foreground">{item.territory || "Territory not set"}</p></div><Badge variant="outline">{month}</Badge></div></CardHeader>
      <CardContent className="grid grid-cols-3 gap-2 text-sm">{[["Leads", item.leadsTarget], ["Demos", item.completedDemosTarget], ["Schools", item.convertedSchoolsTarget]].map(([label, value]) => <div key={String(label)} className="rounded-md bg-muted/50 p-2"><p className="text-xs text-muted-foreground">{label}</p><p className="font-semibold tabular-nums">{value}</p></div>)}</CardContent>
    </Card>)}</div>
  </div>;
}
