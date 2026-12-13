import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { AttendanceDashboard, AttendanceReportFilters } from "@/features/attendance";
import { getAttendanceAndLeaveReportSummary } from "@/server/attendance/leave.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function AttendanceReportsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("attendance.view")) return <AccessDeniedState />;

  const branchId = workspace.context.branchId ?? workspace.authorizedBranches[0]?.id ?? "";
  const yearMonth = new Date().toISOString().slice(0, 7);
  const summary = await getAttendanceAndLeaveReportSummary({
    branchId: branchId || undefined,
    academicSessionId: workspace.context.academicSessionId,
  }).catch(() => ({
    targetDate: new Date().toISOString().slice(0, 10),
    studentAttendance: {
      totalRecords: 0,
      presentCount: 0,
      absentCount: 0,
      percentage: { status: "UNAVAILABLE" as const, unmarkedDays: 0, reason: "No attendance records found." },
    },
    staffAttendance: { totalRecords: 0, presentCount: 0, incompleteCheckoutCount: 0, onLeaveCount: 0 },
    exceptions: { pendingCorrections: 0, pendingLeaveApprovals: 0, alertsQueuedToday: 0 },
    lockPeriods: [],
  }));

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Attendance Reports & Verified Exports"
        description="Download formula-safe CSV/Excel registers or private checksummed PDF attendance statements."
      />
      <AttendanceReportFilters branchId={branchId} yearMonth={yearMonth} />
      <AttendanceDashboard summary={summary} />
    </PageContainer>
  );
}
