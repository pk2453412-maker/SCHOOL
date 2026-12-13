import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { StudentExportsClient } from "@/features/students/views/StudentExtrasClient";
import { getStudentCapacityAndAdmissionMetadata } from "@/server/students/student-admissions.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function StudentExportsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("students.export")) return <AccessDeniedState />;

  const meta = await getStudentCapacityAndAdmissionMetadata();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Authorized student exports"
        description="Permission-scoped CSV, Excel (.xlsx), and PDF student datasets with CSV formula neutralization and audit logging."
      />
      <StudentExportsClient
        branches={meta.branches}
        canViewGuardians={workspace.context.permissions.includes("guardians.view")}
      />
    </PageContainer>
  );
}
