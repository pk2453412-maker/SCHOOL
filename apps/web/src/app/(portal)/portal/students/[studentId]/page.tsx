import { AccessDeniedState, NotFoundState, PageContainer, PageHeader } from "@arclivo/ui";
import { StudentProfileClient } from "@/features/students/views/StudentProfileClient";
import { getStudentAttendanceProfileSummary } from "@/server/attendance/attendance-student.service";
import { getStudentCapacityAndAdmissionMetadata } from "@/server/students/student-admissions.service";
import { getStudentProfile } from "@/server/students/student-core.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("students.view")) return <AccessDeniedState />;

  const { studentId } = await params;
  const [profileData, meta, attendanceSummary] = await Promise.all([
    getStudentProfile(studentId).catch(() => null),
    getStudentCapacityAndAdmissionMetadata(),
    getStudentAttendanceProfileSummary(studentId).catch(() => null),
  ]);
  if (!profileData) return <NotFoundState />;

  const enrichedProfile = {
    ...profileData,
    attendanceSummary,
  };

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title={profileData.student.preferred_display_name}
        description={`Permanent Admission #${profileData.student.admission_number}`}
      />
      <StudentProfileClient
        schoolName={workspace.branding.schoolName}
        profileData={enrichedProfile as unknown as Parameters<typeof StudentProfileClient>[0]["profileData"]}
        branches={meta.branches}
        sessions={meta.sessions}
        permissions={workspace.context.permissions}
      />
    </PageContainer>
  );
}
