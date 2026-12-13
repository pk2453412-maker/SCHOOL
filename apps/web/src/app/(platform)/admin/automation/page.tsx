import {
  AccessDeniedState,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  InlineAlert,
  PageContainer,
  PageHeader,
} from "@arclivo/ui";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { AutomationServiceError } from "@/server/automation/automation-auth";
import { getPlatformAutomationOverview } from "@/server/automation/workflow-runtime.service";

export const dynamic = "force-dynamic";

export default async function PlatformAutomationPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  try {
    const overview = await getPlatformAutomationOverview(actor);
    return (
      <PageContainer className="space-y-5">
        <PageHeader
          title="Platform Automation Engine"
          description="Cross-tenant workflow engine telemetry without exposing private school rules or execution payloads."
        />
        <InlineAlert variant="info">{overview.privacyGuarantee}</InlineAlert>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader><CardTitle className="text-xs text-muted-foreground">Schools</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold">{overview.schoolsCount}</p></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-xs text-muted-foreground">Active Workflows</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold">{overview.activeWorkflowsCount}</p></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-xs text-muted-foreground">Active Schedules</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold">{overview.activeSchedules}</p></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-xs text-muted-foreground">Open Dead Letters</CardTitle></CardHeader>
            <CardContent><p className="text-2xl font-bold">{overview.openDeadLetters}</p></CardContent>
          </Card>
        </div>
      </PageContainer>
    );
  } catch (error) {
    if (error instanceof AutomationServiceError && error.status === 403) {
      return <AccessDeniedState />;
    }
    return (
      <PageContainer>
        <InlineAlert variant="destructive">
          {error instanceof Error ? error.message : "Unable to load platform automation metrics."}
        </InlineAlert>
      </PageContainer>
    );
  }
}
