import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { AUTOMATION_JOB_NAMES, AUTOMATION_QUEUE_NAME } from "@arclivo/automation/jobs";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function PlatformAutomationWorkersPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  return (
    <PageContainer className="space-y-5">
      <PageHeader
        title="Automation BullMQ Workers"
        description="Registered automation background queue contracts and worker concurrency settings."
      />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Queue: {AUTOMATION_QUEUE_NAME}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {AUTOMATION_JOB_NAMES.map((job) => (
            <Badge key={job} variant="outline" className="font-mono text-xs">
              {job}
            </Badge>
          ))}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
