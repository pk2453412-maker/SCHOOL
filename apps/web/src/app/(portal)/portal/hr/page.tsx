import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { HRDashboard } from "@/features/hrms";
import { getHrReportsAndAnalytics } from "@/server/hrms/hrms-lifecycle-comp.service";
import { getRecruitmentDashboardOverview } from "@/server/hrms/hrms-recruitment.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrOverviewDashboardPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.some((p) => p === "hr.view" || p === "employees.view")) {
    return <AccessDeniedState />;
  }

  const [reports, recruitment] = await Promise.all([
    getHrReportsAndAnalytics("OVERVIEW").catch(() => ({
      capacity: { activeStaffCount: 0, staffLimit: null, activeTeacherCount: 0, teacherLimit: null },
      byDepartment: [],
      byCategory: [],
      byBranch: [],
      expiringContracts: [],
      pendingDocumentVerifications: 0,
      pendingOnboardings: 0,
    })),
    getRecruitmentDashboardOverview().catch(() => ({
      requisitionsCount: 0,
      totalCandidates: 0,
      scheduledInterviews: 0,
      offersIssuedOrAccepted: 0,
    })),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Human Resources & Staff Hub"
        description="Live school headcount, teaching faculty capacity, recruitment progress, and HR operations."
      />
      <HRDashboard
        schoolName={workspace.branding.schoolName}
        reports={reports as Parameters<typeof HRDashboard>[0]["reports"]}
        recruitment={recruitment}
      />
    </PageContainer>
  );
}
