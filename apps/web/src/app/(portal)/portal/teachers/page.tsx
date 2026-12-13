import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { TeacherDirectory, type TeacherDirectoryRow } from "@/features/hrms";
import { listEmployeesDirectory } from "@/server/hrms/hrms-employee.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function TeachersDirectoryPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("teachers.view")) return <AccessDeniedState />;

  const data = await listEmployeesDirectory({ isTeacherOnly: true, page: 0, pageSize: 50 });

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Teaching faculty directory"
        description="Teachers share permanent identities in the unified Employee master with extended academic specializations and CMS review drafts."
      />
      <TeacherDirectory
        teachers={data.items as unknown as TeacherDirectoryRow[]}
        canManagePublicProfile={workspace.context.permissions.includes("teachers.manage")}
      />
    </PageContainer>
  );
}
