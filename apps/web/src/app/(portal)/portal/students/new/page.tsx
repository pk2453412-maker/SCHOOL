import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { StudentAdmissionWizard } from "@/features/students/components/StudentAdmissionWizard";
import { getStudentCapacityAndAdmissionMetadata } from "@/server/students/student-admissions.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function NewStudentAdmissionPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("students.create")) return <AccessDeniedState />;

  const meta = await getStudentCapacityAndAdmissionMetadata();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Student admission wizard"
        description="Complete 8-step direct walk-in admission with duplicate detection, capacity enforcement, and initial enrollment."
      />
      <StudentAdmissionWizard
        branches={meta.branches}
        sessions={meta.sessions}
        capacity={meta.capacity}
      />
    </PageContainer>
  );
}
