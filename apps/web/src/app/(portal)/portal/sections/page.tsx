import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { SectionManager, StudentAllocationWizard } from "@/features/academics";
import { listClassSections } from "@/server/academics/academics-structure.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SectionsAllocationPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  if (!workspace.context.permissions.includes("sections.view")) return <AccessDeniedState />;

  const sections = await listClassSections();

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Sections & Balanced Student Placement"
        description="Manage class sections, capacities, homerooms, and fair capacity-enforced allocation without demographic bias."
      />
      <StudentAllocationWizard
        sections={sections.map((s) => ({ id: s.id, name: `${s.class_name} - ${s.name}`, maxCapacity: s.max_capacity }))}
        pendingCount={0}
      />
      <SectionManager
        sections={sections.map((s) => ({
          id: s.id,
          code: s.code,
          name: `${s.class_name} - ${s.name}`,
          maxCapacity: s.max_capacity,
          classTeacherName: s.class_teacher_name,
        }))}
      />
    </PageContainer>
  );
}
