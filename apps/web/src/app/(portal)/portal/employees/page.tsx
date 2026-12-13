import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { EmployeeDirectoryClient, type EmployeeDirectoryItem } from "@/features/hrms";
import { listEmployeesDirectory } from "@/server/hrms/hrms-employee.service";
import { listHrmsMetadata } from "@/server/hrms/hrms-org.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function EmployeesDirectoryPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("employees.view")) return <AccessDeniedState />;

  const [dir, meta] = await Promise.all([
    listEmployeesDirectory({ page: 0, pageSize: 25 }),
    listHrmsMetadata(),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Employees & teaching faculty"
        description="Unified school staff master directory across authorized branches. Salary and banking details remain gated."
      />
      <EmployeeDirectoryClient
        initialItems={dir.items as unknown as EmployeeDirectoryItem[]}
        initialTotal={dir.total}
        branches={workspace.authorizedBranches.map((b) => ({ id: b.id, name: b.name }))}
        departments={meta.departments as Array<{ id: string; name: string }>}
        designations={meta.designations as Array<{ id: string; name: string }>}
        permissions={workspace.context.permissions}
      />
    </PageContainer>
  );
}
