import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { StudentPromotionDialog } from "@/features/students/components/StudentPromotionDialog";
import { getStudentCapacityAndAdmissionMetadata } from "@/server/students/student-admissions.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function StudentPromotionsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const perms = new Set(workspace.context.permissions);
  if (!perms.has("students.promote") && !perms.has("students.manage_enrollment")) return <AccessDeniedState />;

  const meta = await getStudentCapacityAndAdmissionMetadata();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Student promotion & graduation"
        description="Authorized manual session-end promotions, retentions, and graduations preserving all historical enrollments."
      />
      <StudentPromotionDialog branches={meta.branches} sessions={meta.sessions} />
    </PageContainer>
  );
}
