import { AccessDeniedState, PageContainer } from "@arclivo/ui";
import { StudentIdCardStudioClient } from "@/features/students/studio/StudentIdCardStudioClient";
import { getStudentDocumentStudioContext } from "@/server/students/student-document-studio.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function StudentIdCardsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const perms = new Set(workspace.context.permissions);
  if (!perms.has("students.generate_id_card") && !perms.has("students.view")) {
    return <AccessDeniedState />;
  }

  const initialContext = await getStudentDocumentStudioContext("id-cards");

  return (
    <PageContainer width="full">
      <StudentIdCardStudioClient initialContext={initialContext} />
    </PageContainer>
  );
}
