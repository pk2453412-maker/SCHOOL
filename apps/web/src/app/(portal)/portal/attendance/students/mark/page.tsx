import { AccessDeniedState, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { StudentDailyMarkClient } from "@/features/attendance";
import { listAcademicClasses } from "@/server/academics/academics-structure.service";
import { getStudentDailyRegister } from "@/server/attendance/attendance-student.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function MarkStudentAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ academicClassId?: string; sectionId?: string; date?: string }>;
}) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("attendance.view")) return <AccessDeniedState />;

  const sp = await searchParams;
  const classes = await listAcademicClasses().catch(() => []);
  const academicClassId = sp.academicClassId ?? classes[0]?.id ?? "";
  const branchId = workspace.context.branchId ?? classes[0]?.branch_id ?? workspace.authorizedBranches[0]?.id ?? "";
  const academicSessionId = workspace.context.academicSessionId ?? classes[0]?.academic_session_id ?? "";
  const attendanceDate = sp.date ?? new Date().toISOString().slice(0, 10);

  if (!branchId || !academicSessionId || !academicClassId) {
    return (
      <PageContainer className="py-5">
        <PageHeader title="Mark Student Daily Attendance" description="Select an active campus, academic session, and class." />
        <EmptyState
          title="Academic structure required"
          description="Create at least one academic class and session in Phase 19 Academics before loading a class attendance register."
        />
      </PageContainer>
    );
  }

  const register = await getStudentDailyRegister({
    branchId,
    academicSessionId,
    academicClassId,
    sectionId: sp.sectionId ?? null,
    attendanceDate,
  }).catch(() => null);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Student Daily Attendance Register"
        description={`Date: ${attendanceDate} · Unmarked records remain distinct from absences until submitted.`}
      />
      {register ? (
        <StudentDailyMarkClient
          branchId={branchId}
          academicSessionId={academicSessionId}
          academicClassId={academicClassId}
          sectionId={sp.sectionId ?? null}
          attendanceDate={attendanceDate}
          initialSessionId={register.session?.id ?? null}
          initialState={register.session?.submissionState ?? "DRAFT"}
          initialRows={register.roster}
        />
      ) : (
        <EmptyState title="Unable to load register" description="Verify branch and academic session permissions." />
      )}
    </PageContainer>
  );
}
