import { companyTransaction } from "@/server/platform/company-access";
import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { AUTOMATION_JOB_NAMES, AUTOMATION_QUEUE_NAME } from "@arclivo/automation/jobs";
import { getVerifiedPlatformActor } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export default async function PlatformAutomationWorkersPage() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return <AccessDeniedState />;

  const failed = await companyTransaction(actor, "platform.automation.view", (tx) =>
    tx.$queryRaw<Array<{ id: string; school: string; status: string; created_at: Date }>>`
      SELECT * FROM public.company_automation_failures(CURRENT_TIMESTAMP - interval '90 days', true, 50)
    `);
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
      <Card id="failed-jobs" className="mt-4 scroll-mt-20">
        <CardHeader><CardTitle>Open failed jobs</CardTitle></CardHeader>
        <CardContent>{failed.length ? <ul className="divide-y divide-border">{failed.map((row) => <li key={row.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
          <span>{row.school}</span><span className="text-muted-foreground">{row.created_at.toISOString().slice(0, 19).replace("T", " ")} UTC</span><Badge variant="outline">{row.status}</Badge>
        </li>)}</ul> : <p className="text-sm text-muted-foreground">No open failures in the last 90 days.</p>}</CardContent>
      </Card>
    </PageContainer>
  );
}
