import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { EmployeeAttendanceRegister } from "@/features/attendance";
import { listEmployeeAttendanceRegister } from "@/server/attendance/attendance-employee.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function TeacherAttendancePage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("attendance.view")) return <AccessDeniedState />;

  const branchId = workspace.context.branchId ?? workspace.authorizedBranches[0]?.id ?? "";
  const register = await listEmployeeAttendanceRegister({ branchId: branchId || undefined }).catch(() => ({
    attendanceDate: new Date().toISOString().slice(0, 10),
    totalEmployees: 0,
    incompleteCheckoutCount: 0,
    rows: [],
  }));

  const teacherRows = register.rows
    .filter((r) => r.isTeacher)
    .map((r) => ({
      ...r,
      firstCheckInAt: r.firstCheckInAt ? new Date(r.firstCheckInAt).toISOString() : null,
      lastCheckOutAt: r.lastCheckOutAt ? new Date(r.lastCheckOutAt).toISOString() : null,
    }));

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Teacher Attendance Register"
        description="Unified Employee attendance register filtered for teaching faculty without duplicating identity records."
      />
      <EmployeeAttendanceRegister rows={teacherRows} />
    </PageContainer>
  );
}
