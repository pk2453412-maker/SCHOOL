import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { StudentIdCardsClient } from "@/features/students/views/StudentProfileClient";
import { listSchoolStudents } from "@/server/students/student-core.service";
import { listSchoolStudentIdCards } from "@/server/students/student-docs-cards-certs.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function StudentIdCardsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const perms = new Set(workspace.context.permissions);
  if (!perms.has("students.generate_id_card") && !perms.has("students.view")) return <AccessDeniedState />;

  const [cards, directory] = await Promise.all([
    listSchoolStudentIdCards(50),
    listSchoolStudents({ page: 0, pageSize: 50, lifecycleStatus: "ACTIVE" }),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Student ID card generator"
        description="Print-ready PDF identity cards with privacy-minimized, revocable QR verification codes."
      />
      <StudentIdCardsClient
        schoolName={workspace.branding.schoolName}
        cards={cards as unknown as Parameters<typeof StudentIdCardsClient>[0]["cards"]}
        students={directory.items.map((s) => ({
          id: s.id,
          preferred_display_name: s.displayName,
          admission_number: s.admissionNumber,
          class_name: s.currentClassName,
        }))}
      />
    </PageContainer>
  );
}
