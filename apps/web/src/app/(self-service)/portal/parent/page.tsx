import { ParentDashboardView } from "@/features/parent-portal/views/ParentDashboardView";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function ParentWorkspacePage() {
  const workspace = await resolveSchoolWorkspaceContext();
  const schoolName = workspace.status === "READY" ? workspace.branding.schoolName : "Arclivo School";
  return <ParentDashboardView schoolName={schoolName} />;
}
