import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { DepartmentManager } from "@/features/hrms";
import { listHrmsMetadata } from "@/server/hrms/hrms-org.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrDepartmentsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.view")) return <AccessDeniedState />;

  const meta = await listHrmsMetadata();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="School departments" description="Configure academic and operational departments with circular-hierarchy protection." />
      <DepartmentManager departments={meta.departments as Array<{ id: string; code: string; name: string; employee_count?: number; is_active: boolean }>} />
    </PageContainer>
  );
}
