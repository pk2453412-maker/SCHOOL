import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { LeaveCalendar, LeaveDashboard, LeaveWorkspaceClient } from "@/features/attendance";
import {
  listLeaveApplications,
  listLeaveBalances,
  listLeavePolicies,
  listLeaveTypes,
} from "@/server/attendance/leave.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function LeaveManagementPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("leave.view") && !workspace.context.permissions.includes("leave.apply")) {
    return <AccessDeniedState />;
  }

  const branchId = workspace.context.branchId ?? workspace.authorizedBranches[0]?.id ?? "";
  const [leaveTypes, policies, balances, applications] = await Promise.all([
    listLeaveTypes().catch(() => []),
    listLeavePolicies().catch(() => []),
    listLeaveBalances().catch(() => []),
    listLeaveApplications({ branchId: branchId || undefined }).catch(() => []),
  ]);

  const mappedApps = applications.map((a) => ({
    id: a.id,
    applicantName: a.employee?.displayName ?? a.student?.preferredDisplayName ?? "Applicant",
    leaveTypeName: a.leaveType.name,
    startDate: new Date(a.startDate).toISOString().slice(0, 10),
    endDate: new Date(a.endDate).toISOString().slice(0, 10),
    calculatedDaysHundredths: a.calculatedDaysHundredths,
    holidaysExcludedCount: a.holidaysExcludedCount,
    generalReason: a.generalReason ?? "",
    status: a.status,
  }));

  const pendingCount = mappedApps.filter((a) => a.status === "PENDING_APPROVAL" || a.status === "SUBMITTED").length;

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Leave Types, Policies & Approval Workflows"
        description="Holiday-aware leave calculation, integer hundredths ledger, separation-of-duties approvals, and substitute alerts."
      />
      <LeaveDashboard balances={balances} pendingCount={pendingCount} />
      <LeaveWorkspaceClient
        branchId={branchId}
        defaultEmployeeId={balances[0]?.employeeId ?? null}
        leaveTypes={leaveTypes}
        policies={policies}
        applications={mappedApps}
      />
      <LeaveCalendar items={mappedApps.filter((a) => a.status === "APPROVED")} />
    </PageContainer>
  );
}
