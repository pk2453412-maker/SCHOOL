import Link from "next/link";
import { AccessDeniedState, Button, PageContainer, PageHeader } from "@arclivo/ui";
import { SchoolUsersDirectoryClient } from "@/features/school-dashboard/SchoolUsersDirectoryClient";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { listSchoolUsersDirectory, SchoolErpError } from "@/server/school/school-erp.service";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function SchoolSettingsUsersPage() {
  const actor = await getVerifiedSchoolActor();
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (!actor || workspace.status !== "READY") return <AccessDeniedState />;

  const perms = new Set(workspace.context.permissions);
  const render = await (async () => {
    try {
      const members = await listSchoolUsersDirectory(actor);
      return function renderView() { return (
        <PageContainer className="space-y-5 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PageHeader
              title="School users & memberships"
              description="Authorized staff accounts, branch assignments, and active role memberships."
            />
            <div className="flex items-center gap-2">
              {perms.has("users.invite") && (
                <Link href="/portal/settings/users/invite">
                  <Button size="sm">Invite user</Button>
                </Link>
              )}
              <Link href="/portal/settings/roles">
                <Button size="sm" variant="outline">Manage roles</Button>
              </Link>
            </div>
          </div>
          <SchoolUsersDirectoryClient
            currentMembershipId={workspace.context.membershipId}
            canSuspend={perms.has("users.suspend") || perms.has("users.manage")}
            initialUsers={members.map((m) => ({
              id: m.id,
              userId: m.userId,
              displayName: m.user.displayName,
              email: m.user.email,
              membershipType: m.membershipType,
              status: m.status,
              roleNames: m.roleAssignments.map((r) => r.role.displayName),
              branchNames: m.branches.map((b) => b.branch.name),
            }))}
          />
        </PageContainer>
      ); };
    } catch (error) {
      if (error instanceof SchoolErpError && error.status === 403) return function renderView() { return <AccessDeniedState />; };
      throw error;
    }
  })();
  return render();
}
