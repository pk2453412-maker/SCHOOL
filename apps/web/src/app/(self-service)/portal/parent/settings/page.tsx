import { ParentSettingsView } from "@/features/parent-portal/views/ParentSettingsView";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function ParentSettingsPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  const userEmail = workspace.status === "READY" ? workspace.user.email : "";
  return <ParentSettingsView userEmail={userEmail} />;
}
