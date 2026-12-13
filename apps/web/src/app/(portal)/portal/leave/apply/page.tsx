import { AccessDeniedState, EmptyState, PageContainer, PageHeader } from "@arclivo/ui";
import { LeaveApplicationForm } from "@/features/attendance";
import { listLeaveTypes } from "@/server/attendance/leave.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function ApplyLeavePage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("leave.apply") && !workspace.context.permissions.includes("leave.view")) {
    return <AccessDeniedState />;
  }

  const leaveTypes = await listLeaveTypes().catch(() => []);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Submit Leave Application"
        description="Select eligible leave type and dates; weekly offs and school holidays are excluded automatically."
      />
      {leaveTypes.length === 0 ? (
        <EmptyState
          title="No leave types configured yet"
          description="Ask an HR or School Administrator to initialize leave types in /portal/leave."
        />
      ) : (
        <LeaveApplicationForm leaveTypes={leaveTypes} />
      )}
    </PageContainer>
  );
}
