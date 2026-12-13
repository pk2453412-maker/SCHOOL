import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { SubjectGroupEditor, SubjectTable } from "@/features/academics";
import { listSubjectsAndGroups } from "@/server/academics/academics-structure.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SubjectsDirectoryPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("subjects.view")) return <AccessDeniedState />;

  const { subjects, subjectGroups } = await listSubjectsAndGroups();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Subjects & Elective Groups"
        description="Reusable school subjects, laboratory flags, streams, and valid elective combination policies."
      />
      <SubjectTable
        subjects={subjects.map((s) => ({
          id: s.id,
          code: s.code,
          name: s.name,
          category: s.category,
          hasPractical: s.has_practical,
          colorHex: s.color_hex,
        }))}
      />
      <SubjectGroupEditor
        groups={subjectGroups.map((g) => ({
          id: g.id,
          code: g.code,
          name: g.name,
          minSelections: g.min_selections,
          maxSelections: g.max_selections,
        }))}
      />
    </PageContainer>
  );
}
