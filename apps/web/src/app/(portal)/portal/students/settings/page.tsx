import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { StudentSettingsClient } from "@/features/students/views/StudentSettingsClient";
import { getStudentCapacityAndAdmissionMetadata } from "@/server/students/student-admissions.service";
import { listCustomFieldDefinitions } from "@/server/students/student-core.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function StudentSettingsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <AccessDeniedState />;
  const perms = new Set(workspace.context.permissions);
  if (!perms.has("settings.update") && !perms.has("admissions.manage") && !perms.has("students.view")) {
    return <AccessDeniedState />;
  }

  const [meta, fields] = await Promise.all([
    getStudentCapacityAndAdmissionMetadata(),
    listCustomFieldDefinitions(),
  ]);

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Student & admission settings"
        description="Configure admission number formats, custom student fields, and controlled template policies."
      />
      <StudentSettingsClient
        initialConfig={meta.numberConfig}
        initialCustomFields={fields as unknown as Parameters<typeof StudentSettingsClient>[0]["initialCustomFields"]}
      />
    </PageContainer>
  );
}
