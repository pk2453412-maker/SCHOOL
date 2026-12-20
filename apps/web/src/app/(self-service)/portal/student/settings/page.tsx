import { StudentSettingsView } from "@/features/student-portal/views/StudentSettingsView";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function StudentSettingsPage() {
  const actor = await getVerifiedSchoolActor();
  const workspace = actor ? await resolveSchoolWorkspaceContext({ actor }) : null;
  const email = workspace && workspace.status === "READY" ? workspace.user.email : "";
  return <StudentSettingsView studentEmail={email} />;
}
