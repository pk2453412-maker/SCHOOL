import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, PageContainer, PageHeader } from "@arclivo/ui";
import { listActiveOnboardings } from "@/server/hrms/hrms-recruitment.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrOnboardingPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.onboarding.manage")) return <AccessDeniedState />;

  const data = await listActiveOnboardings();
  const items = data.items as Array<{
    onboarding_id: string;
    employee_code: string;
    display_name: string;
    status: string;
    total_tasks: number;
    completed_tasks: number;
  }>;

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Employee onboarding" description="Track checklist completion before marking new hires fully onboarded." />
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base font-semibold">Active Onboarding Queues ({items.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-xs">
          {items.map((row) => (
            <div key={row.onboarding_id} className="flex items-center justify-between rounded-md border border-border p-3">
              <div>
                <p className="font-semibold">{row.display_name} ({row.employee_code})</p>
                <p className="text-muted-foreground">{row.completed_tasks} / {row.total_tasks} tasks completed</p>
              </div>
              <Badge variant="outline">{row.status}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </PageContainer>
  );
}
