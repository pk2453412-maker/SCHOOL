import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { AttendanceImportClient } from "@/features/attendance";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function AttendanceImportPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("attendance.import")) return <AccessDeniedState />;

  const branchId = workspace.context.branchId ?? workspace.authorizedBranches[0]?.id ?? "";

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Bulk Attendance CSV / Excel Import"
        description="Stage, validate, preview row errors, and import formula-safe student or employee attendance batches."
      />
      <AttendanceImportClient branchId={branchId} />
    </PageContainer>
  );
}
