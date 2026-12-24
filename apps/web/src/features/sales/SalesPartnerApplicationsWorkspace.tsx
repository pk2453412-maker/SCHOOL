"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, CardContent, Input, NativeSelect, Textarea } from "@arclivo/ui";
import { RotateCcw } from "lucide-react";
import { formatSalesDateTime, SalesErrorBanner, salesApiFetch } from "./sales-ui-helpers";

type ApplicationStatus = "SUBMITTED" | "UNDER_REVIEW" | "INFORMATION_REQUIRED" | "APPROVED" | "REJECTED";
interface PartnerApplication {
  id: string; email: string; name: string; phone: string; details: Record<string, unknown>; referral_code: string | null; referred_by: string | null;
  status: ApplicationStatus; decision: string | null; created_at: string; updated_at: string;
}
interface ResponseData { items: PartnerApplication[]; total: number; page: number; pageSize: number }

const statuses: ApplicationStatus[] = ["SUBMITTED", "UNDER_REVIEW", "INFORMATION_REQUIRED", "APPROVED", "REJECTED"];

export function SalesPartnerApplicationsWorkspace() {
  const [data, setData] = useState<ResponseData | null>(null);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [decision, setDecision] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    const query = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (status) query.set("status", status);
    if (q.trim()) query.set("q", q.trim());
    try { setData(await salesApiFetch<ResponseData>(`/api/v1/platform/sales/partner-applications?${query}`)); }
    catch (caught) { setError(caught); }
    finally { setLoading(false); }
  }, [page, q, status]);

  useEffect(() => {
    startTransition(() => {
      void load();
    });
  }, [load]);

  async function update(application: PartnerApplication, next: ApplicationStatus) {
    setSaving(application.id); setError(null);
    try {
      await salesApiFetch(`/api/v1/platform/sales/partner-applications/${application.id}`, {
        method: "PATCH", body: JSON.stringify({ status: next, decision: decision[application.id] ?? "", confirm: true }),
      });
      await load();
    } catch (caught) { setError(caught); }
    finally { setSaving(null); }
  }

  return <div className="space-y-4">
    {error !== null && <SalesErrorBanner error={error instanceof Error ? error.message : String(error)} onRetry={() => void load()} />}
    <Card><CardContent className="grid gap-3 pt-4 sm:grid-cols-[1fr_14rem_auto]">
      <Input aria-label="Search applications" placeholder="Name, email, phone or territory" value={q} onChange={(event) => { setQ(event.target.value); setPage(0); }} />
      <NativeSelect aria-label="Application status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}>
        <option value="">All applications</option>{statuses.map((key) => <option key={key} value={key}>{key.replaceAll("_", " ")}</option>)}
      </NativeSelect>
      <Button variant="outline" onClick={() => void load()} disabled={loading}><RotateCcw size={15} aria-hidden />Refresh</Button>
    </CardContent></Card>
    <p className="text-sm text-muted-foreground">{data?.total ?? 0} applications. Approval records the review decision; it does not create an account or grant platform access.</p>
    {loading && !data ? <Card><CardContent className="p-5">Loading applications…</CardContent></Card> : data?.items.length ? <div className="space-y-3">
      {data.items.map((application) => {
        const details = application.details ?? {};
        const territory = [details.city, details.district, details.state].filter((value): value is string => typeof value === "string" && !!value).join(", ");
        const terminal = application.status === "APPROVED";
        return <Card key={application.id}><CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-base font-semibold">{application.name}</h2><p className="text-sm text-muted-foreground">{application.email} · {application.phone}</p><p className="text-sm text-muted-foreground">{territory || "Territory not supplied"} · Submitted {formatSalesDateTime(application.created_at)}</p>{application.referral_code && <p className="text-xs text-muted-foreground">Referred by {application.referred_by ?? application.referral_code}</p>}</div>
            <Badge variant={application.status === "APPROVED" ? "success" : application.status === "REJECTED" ? "destructive" : "outline"}>{application.status.replaceAll("_", " ")}</Badge>
          </div>
          <dl className="grid gap-2 text-sm sm:grid-cols-3">
            <div><dt className="text-muted-foreground">Working area</dt><dd>{typeof details.territory === "string" ? details.territory : "—"}</dd></div>
            <div><dt className="text-muted-foreground">Preferred language</dt><dd>{typeof details.language === "string" ? details.language : "—"}</dd></div>
            <div><dt className="text-muted-foreground">Experience</dt><dd>{typeof details.experience === "string" && details.experience ? details.experience : "Not provided"}</dd></div>
          </dl>
          {application.decision && <p className="rounded-md bg-muted p-3 text-sm">Latest review note: {application.decision}</p>}
          {!terminal && <>
            <Textarea aria-label={`Review note for ${application.name}`} maxLength={500} placeholder="Reason for requesting information or rejecting (required for those decisions)" value={decision[application.id] ?? application.decision ?? ""} onChange={(event) => setDecision((current) => ({ ...current, [application.id]: event.target.value }))} />
            <div className="flex flex-wrap gap-2">
              {(application.status === "REJECTED" ? ["SUBMITTED"] as const : ["UNDER_REVIEW", "INFORMATION_REQUIRED", "APPROVED", "REJECTED"] as const).map((next) => <Button key={next} size="sm" variant={next === "REJECTED" ? "outline" : next === "APPROVED" ? "default" : "secondary"} loading={saving === application.id} disabled={saving !== null} onClick={() => void update(application, next)}>{next === "SUBMITTED" ? "Reopen for resubmission" : next.replaceAll("_", " ")}</Button>)}
            </div>
          </>}
        </CardContent></Card>;
      })}
      <div className="flex items-center justify-between text-sm"><Button variant="outline" size="sm" disabled={page === 0 || loading} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</Button><span>Page {page + 1} · {data.total} total</span><Button variant="outline" size="sm" disabled={(page + 1) * data.pageSize >= data.total || loading} onClick={() => setPage((value) => value + 1)}>Next</Button></div>
    </div> : <Card><CardContent className="p-5 text-sm text-muted-foreground">No partner applications match these filters.</CardContent></Card>}
  </div>;
}
