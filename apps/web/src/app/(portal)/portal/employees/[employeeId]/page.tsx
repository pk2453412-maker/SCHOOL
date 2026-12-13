import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { EmployeeProfileClient, type EmployeeProfilePayload } from "@/features/hrms";
import { listEmployeeAttendanceRegister } from "@/server/attendance/attendance-employee.service";
import { listLeaveBalances } from "@/server/attendance/leave.service";
import { getEmployeeFullProfile } from "@/server/hrms/hrms-employee.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function EmployeeProfilePage({
  params,
}: {
  params: Promise<{ employeeId: string }>;
}) {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("employees.view")) return <AccessDeniedState />;

  const { employeeId } = await params;
  const [profile, empAtt, leaveBalances] = await Promise.all([
    getEmployeeFullProfile(employeeId),
    listEmployeeAttendanceRegister({ employeeId }).catch(() => null),
    listLeaveBalances({ employeeId }).catch(() => []),
  ]);

  const firstDaily = empAtt?.rows[0] ?? null;
  const enriched = {
    ...profile,
    liveAttendance: firstDaily
      ? {
          scheduledMinutes: firstDaily.scheduledMinutes,
          workedMinutes: firstDaily.workedMinutes,
          breakMinutes: 0,
          lateMinutes: firstDaily.lateMinutes,
          earlyDepartureMinutes: firstDaily.earlyDepartureMinutes,
          approvedOvertimeMinutes: firstDaily.approvedOvertimeMinutes,
        }
      : null,
    liveLeaveBalances: leaveBalances,
  };

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title={profile.employee.display_name}
        description={`Employee ${profile.employee.employee_code} · Centralized 18-tab HR and academic record`}
      />
      <EmployeeProfileClient data={enriched as unknown as EmployeeProfilePayload} />
    </PageContainer>
  );
}
