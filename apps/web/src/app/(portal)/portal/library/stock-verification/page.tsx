import { OperationsDesk } from "@/features/librarian-portal/views/OperationsDesk";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
export const dynamic = "force-dynamic";
export default async function Page() {
  const workspace = await resolveSchoolWorkspaceContext();
  const ctx = workspace.status === "READY" ? workspace.context : null;
  return (
    <OperationsDesk
      section="stock-verification"
      scope={[ctx?.schoolId, ctx?.branchId, ctx?.membershipId].join(":")}
      permissions={ctx?.permissions ?? []}
    />
  );
}
