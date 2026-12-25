import { AccessDeniedState } from "@arclivo/ui";
import { FrontOfficePortal } from "@/features/operations/FrontOfficePortal";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function Page() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY" || !workspace.context.permissions.includes("visitors.view")) {
    return <AccessDeniedState />;
  }
  return <FrontOfficePortal timezone={workspace.context.timezone} />;
}
