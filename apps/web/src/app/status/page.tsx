import { Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getPrismaClient } from "@arclivo/database/client";

export const dynamic = "force-dynamic";

export default async function PublicStatusPage() {
  const enabled = process.env.PUBLIC_STATUS_ENABLED === "true";
  let incidents: Array<{ id: string; title: string; status: string; publicSummary: string; detectedAt: Date }> = [];
  if (enabled) {
    incidents = await getPrismaClient().$transaction(async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.public_status_resolution', 'enabled', true)`;
      return tx.platformIncident.findMany({
        where: { publishedAt: { not: null }, resolvedAt: null },
        orderBy: { detectedAt: "desc" },
        take: 20,
        select: { id: true, title: true, status: true, publicSummary: true, detectedAt: true },
      });
    });
  }
  return (
    <PageContainer className="space-y-5">
      <PageHeader title="Platform status" description="Published service status and active public incidents." />
      <Card>
        <CardHeader className="flex-row items-center justify-between"><CardTitle>Platform status</CardTitle><Badge variant={enabled ? "info" : "secondary"}>{enabled ? "ENABLED" : "NOT CONFIGURED"}</Badge></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {enabled
            ? "Status data is loaded from approved public incident records. Detailed infrastructure telemetry is not exposed."
            : "The public status page is disabled until approved status publication is configured."}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Active incidents</CardTitle></CardHeader>
        <CardContent>
          {incidents.length === 0
            ? <p className="text-sm text-muted-foreground">{enabled ? "No active published incidents." : "Status data is not available."}</p>
            : <div className="space-y-3">{incidents.map((incident) => (
                <div key={incident.id} className="border-b border-border pb-3 last:border-0">
                  <div className="flex items-center justify-between gap-3"><p className="font-medium">{incident.title}</p><Badge variant="warning">{incident.status}</Badge></div>
                  <p className="mt-1 text-sm text-muted-foreground">{incident.publicSummary}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Detected {incident.detectedAt.toISOString()}</p>
                </div>
              ))}</div>}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
