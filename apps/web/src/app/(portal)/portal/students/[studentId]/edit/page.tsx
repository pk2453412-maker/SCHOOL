import { AccessDeniedState, NotFoundState, PageContainer, PageHeader } from "@arclivo/ui";
import { StudentEditClient } from "@/features/students/views/StudentExtrasClient";
import { getStudentProfile } from "@/server/students/student-core.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function EditStudentPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("students.update")) return <AccessDeniedState />;

  const { studentId } = await params;
  const profileData = await getStudentProfile(studentId).catch(() => null);
  if (!profileData) return <NotFoundState />;

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title={`Edit ${profileData.student.preferred_display_name}`}
        description={`Admission #${profileData.student.admission_number}`}
      />
      <StudentEditClient student={profileData.student} />
    </PageContainer>
  );
}
