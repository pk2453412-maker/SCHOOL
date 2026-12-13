import { AccessDeniedState, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { EmployeeSeparationDialog } from "@/features/hrms";
import { listEmployeesDirectory } from "@/server/hrms/hrms-employee.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrSeparationPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.separation.manage")) return <AccessDeniedState />;

  const dir = await listEmployeesDirectory({ page: 0, pageSize: 5 });
  const firstEmp = (dir.items as Array<{ id: string }>)[0];

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Separations & exit clearance" description="Preserve historical employment files while immediately revoking school-scoped ERP membership and active ID cards." />
      {firstEmp ? (
        <EmployeeSeparationDialog employeeId={firstEmp.id} />
      ) : (
        <InlineAlert message="No employees available." />
      )}
    </PageContainer>
  );
}
