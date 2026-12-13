import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listVerifiedOperationsHealth, PlatformOperationsError } from "@/server/platform/platform-operations.service";

export const dynamic = "force-dynamic";

export default async function OperationsCenterPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;
  const render = await (async () => {
    try {
      const health = await listVerifiedOperationsHealth(actor);
      return function renderView() { return (
        <PageContainer className="space-y-5">
          <PageHeader title="Operations center" description="Verified connectivity and active operational alerts." />
          <div className="grid gap-3 md:grid-cols-3">
            <Card><CardHeader><CardTitle>PostgreSQL</CardTitle></CardHeader><CardContent><Badge variant="success">{health.database.state}</Badge><p className="mt-2 text-xs text-muted-foreground">Latency measurement: unavailable</p></CardContent></Card>
            <Card><CardHeader><CardTitle>Redis</CardTitle></CardHeader><CardContent><Badge variant="secondary">{health.redis.state}</Badge></CardContent></Card>
            <Card><CardHeader><CardTitle>Active alerts</CardTitle></CardHeader><CardContent><p className="text-2xl font-semibold">{health.activeAlerts}</p></CardContent></Card>
          </div>
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof PlatformOperationsError && error.status === 403) return function renderView() { return <AccessDeniedState />; };
      throw error;
    }
  })();
  return render();
}
