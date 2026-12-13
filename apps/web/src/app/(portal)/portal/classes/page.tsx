import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { ClassTable } from "@/features/academics";
import { listAcademicClasses } from "@/server/academics/academics-structure.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function ClassesDirectoryPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("classes.view")) return <AccessDeniedState />;

  const classes = await listAcademicClasses();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Classes Directory"
        description="Session-scoped academic classes, branch occupancy, and class profiles across authorized campuses."
      />
      <ClassTable
        rows={classes.map((c) => ({
          id: c.id,
          code: c.code,
          name: c.name,
          branchName: c.branch_name,
          sessionName: c.session_name,
          gradeName: c.grade_name,
          sectionCount: c.sectionCount,
          enrolledCount: c.enrolledCount,
          maxCapacity: c.max_capacity,
          status: c.status,
        }))}
      />
    </PageContainer>
  );
}
