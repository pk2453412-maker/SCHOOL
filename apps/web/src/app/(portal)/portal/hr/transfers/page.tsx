import { AccessDeniedState, InlineAlert, PageContainer, PageHeader } from "@arclivo/ui";
import { EmployeeTransferDialog } from "@/features/hrms";
import { listEmployeesDirectory } from "@/server/hrms/hrms-employee.service";
import { listHrmsMetadata } from "@/server/hrms/hrms-org.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrTransfersPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.transfers.manage")) return <AccessDeniedState />;

  const [dir, meta] = await Promise.all([listEmployeesDirectory({ page: 0, pageSize: 5 }), listHrmsMetadata()]);
  const firstEmp = (dir.items as Array<{ id: string }>)[0];

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Branch & department transfers" description="Transfer employees across authorized school branches and departments without losing historical records." />
      {firstEmp ? (
        <EmployeeTransferDialog
          employeeId={firstEmp.id}
          branches={workspace.authorizedBranches.map((b) => ({ id: b.id, name: b.name }))}
          departments={meta.departments as Array<{ id: string; name: string }>}
          designations={meta.designations as Array<{ id: string; name: string }>}
        />
      ) : (
        <InlineAlert message="No active employees available for transfer." />
      )}
    </PageContainer>
  );
}
