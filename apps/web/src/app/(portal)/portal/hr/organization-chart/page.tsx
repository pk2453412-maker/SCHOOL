import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { OrganizationChart } from "@/features/hrms";
import { getSchoolOrganizationChart } from "@/server/hrms/hrms-org.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function HrOrganizationChartPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("hr.view")) return <AccessDeniedState />;

  const chart = await getSchoolOrganizationChart();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader title="Organization chart" description="Reporting lines across authorized school branches without salary or private HR disclosure." />
      <OrganizationChart
        nodes={chart.nodes as Parameters<typeof OrganizationChart>[0]["nodes"]}
        reportingEdges={chart.reportingEdges}
      />
    </PageContainer>
  );
}
