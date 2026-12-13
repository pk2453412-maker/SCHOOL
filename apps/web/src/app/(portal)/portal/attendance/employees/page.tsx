import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { EmployeeAttendanceWorkspaceClient } from "@/features/attendance";
import {
  listAttendanceDevices,
  listEmployeeAttendanceRegister,
  listEmployeeWorkShifts,
} from "@/server/attendance/attendance-employee.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function EmployeeAttendancePage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("attendance.view")) return <AccessDeniedState />;

  const branchId = workspace.context.branchId ?? workspace.authorizedBranches[0]?.id ?? "";
  const yearMonth = new Date().toISOString().slice(0, 7);

  const [register, shifts, devices] = await Promise.all([
    listEmployeeAttendanceRegister({ branchId: branchId || undefined }).catch(() => ({
      attendanceDate: new Date().toISOString().slice(0, 10),
      totalEmployees: 0,
      incompleteCheckoutCount: 0,
      rows: [],
    })),
    listEmployeeWorkShifts(branchId || undefined).catch(() => []),
    workspace.context.permissions.includes("attendance.manage_devices")
      ? listAttendanceDevices(branchId || undefined).catch(() => [])
      : Promise.resolve([]),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Employee & Faculty Time Tracking"
        description="Immutable check-in/out events, overnight shifts, QR sessions, simulated dev devices, and payroll month locks."
      />
      <EmployeeAttendanceWorkspaceClient
        branchId={branchId}
        yearMonth={yearMonth}
        rows={register.rows.map((r) => ({
          ...r,
          firstCheckInAt: r.firstCheckInAt ? new Date(r.firstCheckInAt).toISOString() : null,
          lastCheckOutAt: r.lastCheckOutAt ? new Date(r.lastCheckOutAt).toISOString() : null,
        }))}
        shifts={shifts}
        devices={devices}
      />
    </PageContainer>
  );
}
