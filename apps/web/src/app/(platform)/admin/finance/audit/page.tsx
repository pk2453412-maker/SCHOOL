import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { CompanyFinanceError, listCompanyFinancialAuditHistory } from "@/server/platform/company-finance.service";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function CompanyFinancialAuditPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  try {
    const entries = await listCompanyFinancialAuditHistory(actor);
    return <PageContainer className="space-y-5"><PageHeader title="Company finance audit history" description="Append-only history of company financial changes, statement matching and status transitions." />
      <Card><CardHeader><CardTitle>Latest audit events</CardTitle></CardHeader><CardContent>
        {entries.length ? <div className="space-y-3">{entries.map((entry) => <article key={entry.id} className="rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-medium">{entry.action.replaceAll("_", " ")}</h2><p className="mt-1 text-xs text-muted-foreground">{entry.entityKind}{entry.entityId ? ` · ${entry.entityId}` : ""} · Actor membership {entry.actorMembershipId}</p></div><time className="text-xs text-muted-foreground">{new Date(entry.createdAt).toISOString().replace("T", " ").slice(0, 19)} UTC</time></div>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all rounded bg-muted/50 p-2 text-xs">{JSON.stringify(entry.metadata, null, 2)}</pre>
        </article>)}</div> : <p className="text-sm text-muted-foreground">No company finance audit entries have been recorded.</p>}
      </CardContent></Card>
    </PageContainer>;
  } catch (error) { if (error instanceof CompanyFinanceError && error.status === 403) return <AccessDeniedState />; throw error; }
}
