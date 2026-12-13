import Link from "next/link";
import { AccessDeniedState, PageContainer } from "@arclivo/ui";
import { authorizeSchoolPermission } from "@arclivo/permissions/server";
import { getVerifiedSchoolActor } from "../../../../../server/authorization-context";
import { AccessReviewPanel } from "./access-review-panel";

export const dynamic = "force-dynamic";

export default async function AccessReviewsPage() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return <PageContainer><AccessDeniedState /></PageContainer>;
  const viewDecision = await authorizeSchoolPermission({ actor, permission: "roles.view" });
  if (!viewDecision.allowed || viewDecision.scope !== "SCHOOL") {
    return <PageContainer><AccessDeniedState /></PageContainer>;
  }

  const [manageDecision, revokeDecision] = await Promise.all([
    authorizeSchoolPermission({ actor, permission: "roles.manage_permissions" }),
    authorizeSchoolPermission({ actor, permission: "roles.revoke" }),
  ]);

  return (
    <PageContainer className="space-y-6 py-4">
      <div className="flex flex-wrap gap-2 border-b border-border pb-3 text-xs">
        <Link href="/settings/access" className="rounded px-2.5 py-1 text-muted-foreground hover:bg-muted">
          Roles & assignments
        </Link>
        <Link href="/settings/access/overrides" className="rounded px-2.5 py-1 text-muted-foreground hover:bg-muted">
          Permission overrides
        </Link>
        <Link href="/settings/access/reviews" className="rounded bg-primary px-2.5 py-1 font-medium text-primary-foreground">
          Access reviews
        </Link>
      </div>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Access reviews</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Review active school role assignments, record retention decisions, and revoke access where authorized.
        </p>
      </header>
      <AccessReviewPanel
        canManage={manageDecision.allowed && manageDecision.scope === "SCHOOL"}
        canRevoke={revokeDecision.allowed && revokeDecision.scope === "SCHOOL"}
      />
    </PageContainer>
  );
}
