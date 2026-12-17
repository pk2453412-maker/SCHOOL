import { AccessDeniedState, PageContainer } from "@arclivo/ui";
import { StudentCertificateStudioClient } from "@/features/students/studio/StudentCertificateStudioClient";
import { getStudentDocumentStudioContext } from "@/server/students/student-document-studio.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function StudentCertificatesPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const perms = new Set(workspace.context.permissions);
  if (
    !perms.has("students.issue_certificate") &&
    !perms.has("students.approve_certificate") &&
    !perms.has("students.view")
  ) {
    return <AccessDeniedState />;
  }

  const initialContext = await getStudentDocumentStudioContext("certificates");

  return (
    <PageContainer width="full">
      <StudentCertificateStudioClient initialContext={initialContext} />
    </PageContainer>
  );
}
