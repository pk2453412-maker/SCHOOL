import { ParentHelpView } from "@/features/parent-portal/views/ParentHelpView";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function ParentHelpPage() {
  const workspace = await resolveSchoolWorkspaceContext();
  const schoolName = workspace.status === "READY" ? workspace.branding.schoolName : "Arclivo School";
  return <ParentHelpView schoolName={schoolName} />;
}
