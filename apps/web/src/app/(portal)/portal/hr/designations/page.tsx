import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { DesignationManager } from "@/features/hrms";
import { listHrmsMetadata } from "@/server/hrms/hrms-org.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrDesignationsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.view")) return <AccessDeniedState />;

  const meta = await listHrmsMetadata();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Employee designations" description="Define school job titles strictly decoupled from RBAC system role privileges." />
      <DesignationManager designations={meta.designations as Array<{ id: string; code: string; name: string; hierarchy_level: number; is_teaching_role: boolean }>} />
    </PageContainer>
  );
}
