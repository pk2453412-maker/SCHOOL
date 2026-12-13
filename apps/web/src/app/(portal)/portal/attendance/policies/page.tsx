import { AccessDeniedState, Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { listAttendancePolicies } from "@/server/attendance/attendance-student.service";
import { listEmployeeWorkShifts } from "@/server/attendance/attendance-employee.service";
import { ShiftEditor } from "@/features/attendance";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function AttendancePoliciesPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("attendance.view")) return <AccessDeniedState />;

  const branchId = workspace.context.branchId ?? workspace.authorizedBranches[0]?.id ?? "";
  const [policies, shifts] = await Promise.all([
    listAttendancePolicies({ branchId: branchId || undefined }).catch(() => []),
    listEmployeeWorkShifts(branchId || undefined).catch(() => []),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Effective-Dated Attendance Policies & Work Shifts"
        description="Configure school, branch, grade, and shift attendance policies without altering finalized historical registers."
      />
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Configured Policies</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {policies.length === 0 ? (
            <EmptyState
              title="Using default school policy"
              description="Create versioned attendance policies via API or settings when custom thresholds are required."
            />
          ) : (
            policies.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
                <div>
                  <p className="font-medium text-foreground">{p.name} (v{p.versionNumber})</p>
                  <p className="text-muted-foreground">
                    Method: {p.recordingMethod} · Grace: {p.gracePeriodMinutes}m · Late: {p.lateThresholdMinutes}m · Correction window: {p.correctionWindowDays}d
                  </p>
                </div>
                <Badge variant="outline">{p.audience}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
      <ShiftEditor shifts={shifts} />
    </PageContainer>
  );
}
