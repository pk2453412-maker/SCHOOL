import Link from "next/link";
import { AccessDeniedState, PageContainer } from "@arclivo/ui";
import { authorizeSchoolPermission } from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "../../../../server/authorization-context";
import { RoleManagementPanel } from "./role-management-panel";

export const dynamic = "force-dynamic";

export default async function AccessControlPage() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }
  const decision = await authorizeSchoolPermission({ actor, permission: "roles.view" });
  if (!decision.allowed || decision.scope !== "SCHOOL") {
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }

  const [
    assignmentDecision,
    usersDecision,
    createDecision,
    updateDecision,
    permissionManagementDecision,
    archiveDecision,
    revokeDecision,
  ] = await Promise.all([
    authorizeSchoolPermission({ actor, permission: "roles.assign" }),
    authorizeSchoolPermission({ actor, permission: "users.view" }),
    authorizeSchoolPermission({ actor, permission: "roles.create" }),
    authorizeSchoolPermission({ actor, permission: "roles.update" }),
    authorizeSchoolPermission({ actor, permission: "roles.manage_permissions" }),
    authorizeSchoolPermission({ actor, permission: "roles.archive" }),
    authorizeSchoolPermission({ actor, permission: "roles.revoke" }),
  ]);

  return (
    <PageContainer className="space-y-4 py-4">
      <div className="flex flex-wrap gap-2 border-b border-border pb-3 text-xs">
        <Link href="/settings/access" className="rounded bg-primary px-2.5 py-1 font-medium text-primary-foreground">
          Roles & assignments
        </Link>
        <Link href="/settings/access/overrides" className="rounded px-2.5 py-1 text-muted-foreground hover:bg-muted">
          Permission overrides
        </Link>
        <Link href="/settings/access/reviews" className="rounded px-2.5 py-1 text-muted-foreground hover:bg-muted">
          Access reviews
        </Link>
      </div>
      <RoleManagementPanel
        canCreateRoles={
          createDecision.allowed &&
          createDecision.scope === "SCHOOL" &&
          permissionManagementDecision.allowed &&
          permissionManagementDecision.scope === "SCHOOL"
        }
        canUpdateRoles={
          updateDecision.allowed &&
          updateDecision.scope === "SCHOOL" &&
          permissionManagementDecision.allowed &&
          permissionManagementDecision.scope === "SCHOOL"
        }
        canAssign={
          assignmentDecision.allowed &&
          assignmentDecision.scope === "SCHOOL" &&
          usersDecision.allowed &&
          usersDecision.scope === "SCHOOL"
        }
        canArchive={archiveDecision.allowed && archiveDecision.scope === "SCHOOL"}
        canRevoke={revokeDecision.allowed && revokeDecision.scope === "SCHOOL"}
      />
    </PageContainer>
  );
}
