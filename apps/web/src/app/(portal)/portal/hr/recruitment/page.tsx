import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { RecruitmentBoard, type CandidateRow } from "@/features/hrms";
import { getRecruitmentDashboardOverview, listCandidatesPipeline } from "@/server/hrms/hrms-recruitment.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrRecruitmentPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.recruitment.view")) return <AccessDeniedState />;

  const [overview, candData] = await Promise.all([
    getRecruitmentDashboardOverview(),
    listCandidatesPipeline(),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Recruitment & hiring pipeline" description="Integrates Phase 14 website career applications, interviews, immutable offers, and atomic employee conversion." />
      <RecruitmentBoard
        overview={overview}
        candidates={candData.items as unknown as CandidateRow[]}
        branches={workspace.authorizedBranches.map((b) => ({ id: b.id, name: b.name }))}
      />
    </PageContainer>
  );
}
