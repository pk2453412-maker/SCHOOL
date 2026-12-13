import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { AttendanceStatus } from "@/features/attendance";
import { listAttendanceCorrectionRequests } from "@/server/attendance/attendance-employee.service";
import { getAttendanceAndLeaveReportSummary } from "@/server/attendance/leave.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function AttendanceCorrectionsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("attendance.view")) return <AccessDeniedState />;

  const branchId = workspace.context.branchId ?? workspace.authorizedBranches[0]?.id ?? "";
  const [requests, summary] = await Promise.all([
    listAttendanceCorrectionRequests({ branchId: branchId || undefined }).catch(() => []),
    getAttendanceAndLeaveReportSummary({ branchId: branchId || undefined }).catch(() => null),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Attendance Corrections & Payroll Period Locks"
        description="Audited correction workflow that updates derived summaries while keeping original raw punch timestamps immutable."
      />

      {summary && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Monthly Lock & Payroll Attendance Snapshots</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2 text-xs">
            {summary.lockPeriods.length === 0 ? (
              <p className="text-muted-foreground">No monthly periods locked yet.</p>
            ) : (
              summary.lockPeriods.map((lp) => (
                <div key={lp.id} className="flex items-center gap-2 rounded-md border border-border px-3 py-1.5">
                  <span className="font-mono font-semibold">{lp.yearMonth}</span>
                  <AttendanceStatus status={lp.status} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {requests.length === 0 ? (
        <EmptyState title="No correction requests" description="No attendance correction requests have been submitted yet." />
      ) : (
        <div className="space-y-2">
          {requests.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                <div>
                  <p className="font-medium text-foreground">
                    {r.targetDomain} · {new Date(r.attendanceDate).toISOString().slice(0, 10)}
                  </p>
                  <p className="text-muted-foreground">
                    {r.previousStatus} → {r.requestedStatus} · {r.reason}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{r.targetDomain}</Badge>
                  <AttendanceStatus status={r.status} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
