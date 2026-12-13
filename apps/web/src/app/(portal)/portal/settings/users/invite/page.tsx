import { AccessDeniedState, PageContainer, PageHeader } from "@arclivo/ui";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { InviteSchoolUserForm } from "@/features/school-dashboard/SchoolSettingsClients";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export default async function InviteSchoolUserPage() {
  const actor = await getVerifiedSchoolActor();
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (!actor || workspace.status !== "READY") return <AccessDeniedState />;

  const perms = new Set(workspace.context.permissions);
  if (!perms.has("users.invite") && !perms.has("users.manage")) {
    return <AccessDeniedState />;
  }

  const roles = await withTenantTransaction(
    getPrismaClient(),
    { schoolId: workspace.context.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId! },
    async (tx) =>
      tx.role.findMany({
        where: {
          context: "SCHOOL",
          isActive: true,
          archivedAt: null,
          OR: [{ schoolId: null }, { schoolId: workspace.context.schoolId }],
        },
        orderBy: [{ displayName: "asc" }],
        select: { id: true, key: true, displayName: true, context: true },
      }),
  );

  return (
    <PageContainer className="space-y-5 py-5">
      <PageHeader
        title="Invite school user"
        description="Assign an authorized role and branch scope within your own delegation authority."
      />
      <InviteSchoolUserForm
        roles={roles
          .filter((r) => !r.key.startsWith("PLATFORM_"))
          .map((r) => ({ ...r, scopeType: r.context }))}
        branches={workspace.authorizedBranches.map((b) => ({ id: b.id, name: b.name, code: b.code }))}
      />
    </PageContainer>
  );
}
