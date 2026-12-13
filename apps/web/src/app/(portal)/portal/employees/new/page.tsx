import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { EmployeeWizardClient } from "@/features/hrms";
import { listHrmsMetadata } from "@/server/hrms/hrms-org.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function RegisterEmployeePage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("employees.create")) return <AccessDeniedState />;

  const meta = await listHrmsMetadata();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Register employee or teacher"
        description="Complete the 9-step HR registration workflow with automatic employee codes, duplicate detection, and permission-gated compensation & account setup."
      />
      <EmployeeWizardClient
        branches={workspace.authorizedBranches.map((b) => ({ id: b.id, name: b.name }))}
        departments={meta.departments as Array<{ id: string; name: string }>}
        designations={meta.designations as Array<{ id: string; name: string }>}
        categories={meta.categories as Array<{ key: string; name: string }>}
        canManageCompensation={workspace.context.permissions.includes("hr.compensation.manage")}
        canManageAccounts={workspace.context.permissions.includes("employees.manage_accounts")}
      />
    </PageContainer>
  );
}
