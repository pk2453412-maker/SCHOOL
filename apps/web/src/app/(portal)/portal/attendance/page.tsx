import Link from "next/link";
import { AccessDeniedState, Button, PageContainer, PageHeader } from "@arclivo/ui";
import { AttendanceDashboard } from "@/features/attendance";
import { listAcademicClasses } from "@/server/academics/academics-structure.service";
import { getAttendanceAndLeaveReportSummary } from "@/server/attendance/leave.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function AttendanceOverviewPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("attendance.view")) return <AccessDeniedState />;

  const branchId = workspace.context.branchId ?? workspace.authorizedBranches[0]?.id ?? "";
  const [summary, classes] = await Promise.all([
    getAttendanceAndLeaveReportSummary({
      branchId: branchId || undefined,
      academicSessionId: workspace.context.academicSessionId,
    }).catch(() => ({
      targetDate: new Date().toISOString().slice(0, 10),
      studentAttendance: {
        totalRecords: 0,
        presentCount: 0,
        absentCount: 0,
        percentage: { status: "UNAVAILABLE" as const, unmarkedDays: 0, reason: "No attendance recorded yet." },
      },
      staffAttendance: { totalRecords: 0, presentCount: 0, incompleteCheckoutCount: 0, onLeaveCount: 0 },
      exceptions: { pendingCorrections: 0, pendingLeaveApprovals: 0, alertsQueuedToday: 0 },
      lockPeriods: [],
    })),
    listAcademicClasses().catch(() => []),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Attendance Control Center"
        description="Student daily & period registers, employee time tracking, QR sessions, leave coordination, and payroll lock readiness."
      />

      <AttendanceDashboard summary={summary} />

      <div className="flex flex-wrap gap-2">
        <Link href={`/portal/attendance/students/mark${classes[0]?.id ? `?academicClassId=${classes[0].id}` : ""}`}>
          <Button size="sm">Mark Student Daily Attendance</Button>
        </Link>
        <Link href="/portal/attendance/periods"><Button variant="outline" size="sm">Period Attendance & Reconciliation</Button></Link>
        <Link href="/portal/attendance/employees"><Button variant="outline" size="sm">Staff Check-In, Shifts & QR</Button></Link>
        <Link href="/portal/attendance/corrections"><Button variant="outline" size="sm">Corrections & Payroll Locks</Button></Link>
        <Link href="/portal/attendance/policies"><Button variant="outline" size="sm">Attendance Policies</Button></Link>
        <Link href="/portal/attendance/import"><Button variant="outline" size="sm">Bulk CSV / Excel Import</Button></Link>
        <Link href="/portal/attendance/reports"><Button variant="outline" size="sm">Reports & PDF/CSV Export</Button></Link>
        <Link href="/portal/leave"><Button variant="outline" size="sm">Leave Management</Button></Link>
      </div>
    </PageContainer>
  );
}
