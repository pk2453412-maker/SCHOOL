import { AccessDeniedState, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { PerformanceReviewForm } from "@/features/hrms";
import { listEmployeesDirectory } from "@/server/hrms/hrms-employee.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrPerformancePage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.performance.view")) return <AccessDeniedState />;

  const dir = await listEmployeesDirectory({ page: 0, pageSize: 5 });
  const firstEmp = (dir.items as Array<{ id: string; display_name: string }>)[0];

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Performance reviews" description="Structured qualitative evaluations and development goals. Automated student-score penalties are strictly prohibited." />
      {firstEmp ? (
        <PerformanceReviewForm employeeId={firstEmp.id} />
      ) : (
        <InlineAlert message="Register employees before opening performance review cycles." />
      )}
    </PageContainer>
  );
}
