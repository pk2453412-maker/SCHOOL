import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { StudentCertificatesClient } from "@/features/students/views/StudentProfileClient";
import { listSchoolStudents } from "@/server/students/student-core.service";
import { listSchoolStudentCertificates } from "@/server/students/student-docs-cards-certs.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function StudentCertificatesPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const perms = new Set(workspace.context.permissions);
  if (!perms.has("students.issue_certificate") && !perms.has("students.approve_certificate") && !perms.has("students.view")) {
    return <AccessDeniedState />;
  }

  const [certificates, directory] = await Promise.all([
    listSchoolStudentCertificates(50),
    listSchoolStudents({ page: 0, pageSize: 50 }),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Student certificates"
        description="Draft, approve, and issue immutable certificate PDF snapshots archived in private school storage."
      />
      <StudentCertificatesClient
        certificates={certificates as unknown as Parameters<typeof StudentCertificatesClient>[0]["certificates"]}
        students={directory.items.map((s) => ({
          id: s.id,
          preferred_display_name: s.displayName,
          admission_number: s.admissionNumber,
        }))}
      />
    </PageContainer>
  );
}
