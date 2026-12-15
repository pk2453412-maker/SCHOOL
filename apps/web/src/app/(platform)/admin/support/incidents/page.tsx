import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";

export const dynamic = "force-dynamic";

export default async function IncidentManagementPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const incidents = await withPlatformTransaction(getPrismaClient(), {
    userId: actor.userId,
    platformMembershipId: actor.platformMembershipId!,
  }, async (tx) => tx.platformIncident.findMany({ orderBy: { detectedAt: "desc" }, take: 100 }));
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Incident management"
        description="Investigation, publication, and resolution history. Public telemetry exposes only incidents marked public."
      />
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs text-muted-foreground">
          <span>
            Public status mirror checks <code className="text-foreground">/status</code> and{" "}
            <code className="text-foreground">/api/v1/public/status</code> without exposing internal notes.
          </span>
          <a
            href="/status"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-primary underline underline-offset-4"
          >
            Inspect Public Status Page
          </a>
        </CardContent>
      </Card>
      {incidents.length === 0 ? <Card><CardHeader><CardTitle>No incidents</CardTitle></CardHeader><CardContent className="text-sm text-muted-foreground">No incident records are available.</CardContent></Card> : (
        <div className="grid gap-3">{incidents.map((incident) => (
          <Card key={incident.id}><CardHeader className="flex-row items-center justify-between"><CardTitle>{incident.title}</CardTitle><Badge variant={incident.status === "RESOLVED" ? "success" : "warning"}>{incident.status} · {incident.severity}</Badge></CardHeader><CardContent className="text-sm text-muted-foreground">{incident.publicSummary}</CardContent></Card>
        ))}</div>
      )}
    </PageContainer>
  );
}
