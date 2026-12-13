import { AccessDeniedState, Card, CardContent, CardHeader, CardTitle, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformAutomationOverview } from "@/server/automation/workflow-runtime.service";

export const dynamic = "force-dynamic";

export default async function PlatformAutomationMonitoringPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  const overview = await getPlatformAutomationOverview(actor);
  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Automation Execution Monitoring"
        description="Aggregate status counts and dead-letter queue thresholds across platform tenants."
      />
      <InlineAlert variant="info">{overview.privacyGuarantee}</InlineAlert>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Aggregate Execution Status Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {overview.executionCounts.map((row) => (
            <div key={row.status} className="flex justify-between border-b border-border/50 pb-1.5">
              <span className="font-medium">{row.status}</span>
              <span className="font-mono">{row._count._all}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
