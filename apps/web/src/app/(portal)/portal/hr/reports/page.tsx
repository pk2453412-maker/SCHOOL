import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { HRReportFilters } from "@/features/hrms";
import { getHrReportsAndAnalytics } from "@/server/hrms/hrms-lifecycle-comp.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrReportsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.reports.view")) return <AccessDeniedState />;

  const reports = await getHrReportsAndAnalytics("FULL");
  const view = {
    capacity: {
      activeStaffCount: reports.capacity.activeStaffCount,
      staffLimit: reports.capacity.staffLimit,
      activeTeacherCount: reports.capacity.activeTeacherCount,
      teacherLimit: reports.capacity.teacherLimit,
    },
    byDepartment: reports.byDepartment,
    byCategory: reports.byCategory,
    byBranch: reports.byBranch,
    expiringContracts: reports.expiringContracts.map((row) => ({
      contract_number: String(row.contract_number ?? ""),
      end_date: String(row.end_date ?? ""),
      display_name: String(row.display_name ?? ""),
    })),
    pendingDocumentVerifications: reports.pendingDocumentVerifications,
    pendingOnboardings: reports.pendingOnboardings,
  };

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="HR workforce & compliance reports" description="Real-time headcount, department breakdowns, contract expiration alerts, and document review queues." />
      <HRReportFilters reports={view} />
    </PageContainer>
  );
}
