import { ParentProfileView } from "@/features/parent-portal/views/ParentProfileView";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function ParentProfilePage() {
  const workspace = await resolveSchoolWorkspaceContext();
  const fallbackName = workspace.status === "READY" ? workspace.user.fullName : "Parent";
  const fallbackEmail = workspace.status === "READY" ? workspace.user.email : "";
  return <ParentProfileView fallbackName={fallbackName} fallbackEmail={fallbackEmail} />;
}
