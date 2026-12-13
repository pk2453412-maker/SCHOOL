import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { SchoolActivityTimeline } from "@/features/school-dashboard/SchoolActivityTimeline";
import { getSchoolActivityTimeline, SchoolErpError } from "@/server/school/school-erp.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolActivityPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const render = await (async () => {
    try {
      const timeline = await getSchoolActivityTimeline({ workspace, page: 0, pageSize: 30 });
      return function renderView() { return (
        <PageContainer className="space-y-5 py-5">
          <PageHeader
            title="School activity timeline"
            description="Permission-filtered audit and operational events across your authorized branch scope."
          />
          <SchoolActivityTimeline items={timeline.items} total={timeline.total} />
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof SchoolErpError && error.status === 403) return function renderView() { return <AccessDeniedState />; };
      throw error;
    }
  })();
  return render();
}
