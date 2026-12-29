import { CirculationDesk } from "@/features/librarian-portal/views/CirculationDesk";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function Page() {
  const workspace = await resolveSchoolWorkspaceContext();
  if (workspace.status !== "READY") return <CirculationDesk permissions={[]} />;
  const { schoolId, branchId, membershipId, permissions } = workspace.context;
  const scope = [schoolId, branchId, membershipId].join(":");
  return (
    <CirculationDesk
      key={scope}
      scope={scope}
      timezone={workspace.context.timezone || "UTC"}
      permissions={permissions}
    />
  );
}
