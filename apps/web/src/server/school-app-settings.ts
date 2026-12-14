import "server-only";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";
import { resolvePublicSchoolApplication } from "@/server/mobile-app-distribution.service";

export type SchoolMobilePermission =
  | "school.mobile_app.view"
  | "school.mobile_app.download_qr"
  | "school.mobile_app.download_poster"
  | "school.mobile_app.analytics.view"
  | "school.mobile_app.request_update";

export async function getSchoolAppSettings(requiredPermission: SchoolMobilePermission = "school.mobile_app.view") {
  const actor = await getVerifiedSchoolActor();
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (!actor || workspace.status !== "READY") return null;

  const perms = workspace.context.schoolWidePermissions;
  const legacyPerm = requiredPermission === "school.mobile_app.request_update" ? "school.mobile.manage" : "school.mobile.view";
  if (!perms.includes(requiredPermission) && !perms.includes(legacyPerm)) {
    return null;
  }

  const result = await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: actor.schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId,
    },
    async (tx) => {
      const app = await tx.schoolApplication.findUnique({
        where: { schoolId: actor.schoolId },
        select: { applicationName: true, school: { select: { name: true } } },
      });
      const primary = await tx.domain.findFirst({
        where: { schoolId: actor.schoolId, isPrimary: true, isActive: true, lifecycleStatus: "ACTIVE", routingStatus: "ACTIVE" },
        select: { normalizedHostname: true },
      });
      const releases = await tx.$queryRaw<Array<{ platform: string; status: string; version: string }>>`
        SELECT platform, status, version_name AS version FROM school_application_releases
        WHERE school_id = ${actor.schoolId}::uuid ORDER BY created_at DESC LIMIT 20
      `;
      return { app, releases, hostname: primary?.normalizedHostname };
    },
  );
  const published = result.hostname ? await resolvePublicSchoolApplication(result.hostname) : null;
  const origin = published?.schoolId === actor.schoolId ? `https://${result.hostname}` : null;
  return { ...result, origin, published: origin ? published : null, schoolId: actor.schoolId };
}

export async function loadSchoolAppAnalytics(schoolId: string, start: Date, end: Date) {
  return withTenantTransaction(getPrismaClient(), { schoolId }, (tx) => tx.$queryRaw<Array<{ event: string; count: number }>>`
    SELECT event_type AS event, count(*)::integer AS count FROM application_download_events
    WHERE school_id = ${schoolId}::uuid AND occurred_at >= ${start} AND occurred_at < ${end}
    GROUP BY event_type ORDER BY event_type
  `);
}
