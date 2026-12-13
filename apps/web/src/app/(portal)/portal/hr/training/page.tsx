import { AccessDeniedState, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { TrainingManager } from "@/features/hrms";
import { listEmployeesDirectory } from "@/server/hrms/hrms-employee.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrTrainingPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.training.manage")) return <AccessDeniedState />;

  const dir = await listEmployeesDirectory({ page: 0, pageSize: 5 });
  const firstEmp = (dir.items as Array<{ id: string }>)[0];

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Training & professional development" description="Log teacher workshops, campus safety sessions, and technical certifications." />
      {firstEmp ? <TrainingManager employeeId={firstEmp.id} /> : <InlineAlert message="No employees available yet." />}
    </PageContainer>
  );
}
