import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { CurriculumEditor } from "@/features/academics";
import { listCurriculums } from "@/server/academics/academics-structure.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function AcademicCurriculumPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("curriculum.view")) return <AccessDeniedState />;

  const curriculums = await listCurriculums();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Academic Curriculums"
        description="Session-specific compulsory and elective subject period allocations without cross-session enrollment leaks."
      />
      <CurriculumEditor
        curriculums={curriculums.map((c) => ({
          id: c.id,
          title: c.title,
          gradeName: c.grade_name,
          version: c.version,
          status: c.status,
        }))}
      />
    </PageContainer>
  );
}
