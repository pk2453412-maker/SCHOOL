import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

const httpsLink = z.url({ protocol: /^https$/ }).max(500).refine(value => {
  const url = new URL(value);
  return !url.username && !url.password;
});
const schema = z.object({
  publicDownloadsEnabled: z.boolean(), poweredByEnabled: z.boolean(),
  privacyPolicyUrl: httpsLink.nullable(), termsUrl: httpsLink.nullable(),
  minimumSupportedVersionCode: z.number().int().min(1).max(2_100_000_000),
  requireLatest: z.boolean().default(false),
}).strict();

export async function PATCH(request: Request, context: { params: Promise<{ schoolAppId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success || !z.uuid().safeParse(schoolAppId).success) return errorResponse("INVALID_POLICY", "Invalid application distribution policy.", 400);

  const data = input.data;
  return withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId! }, async tx => {
    if (!(await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.publish" })).allowed) {
      return errorResponse("FORBIDDEN", "Distribution management denied.", 403);
    }
    const [app] = await tx.$queryRaw<Array<{ id: string; schoolId: string }>>`
      SELECT id, school_id AS "schoolId" FROM school_applications WHERE id=${schoolAppId}::uuid FOR UPDATE
    `;
    if (!app) return errorResponse("APPLICATION_UNAVAILABLE", "Application unavailable.", 404);
    const [active] = await tx.$queryRaw<Array<{ versionCode: number }>>`
      SELECT r.version_code AS "versionCode" FROM application_distribution_configurations dc
      JOIN school_application_releases r ON r.id=dc.active_android_release_id AND r.school_id=dc.school_id
        AND r.application_id=dc.application_id AND r.status='PUBLISHED' AND r.platform='ANDROID'
      WHERE dc.application_id=${app.id}::uuid
    `;
    if ((data.minimumSupportedVersionCode > 1 || data.requireLatest) && (!active || data.minimumSupportedVersionCode > active.versionCode)) {
      return errorResponse("NO_COMPATIBLE_RELEASE", "Publish a compatible Android release before enforcing the update.", 409);
    }
    const policy = data.requireLatest ? "REQUIRED" : "OPTIONAL";
    await tx.$executeRaw`
      INSERT INTO application_distribution_configurations (id,school_id,application_id,public_downloads_enabled,powered_by_enabled,
        privacy_policy_url,terms_url,updated_at)
      VALUES (gen_random_uuid(),${app.schoolId}::uuid,${app.id}::uuid,${data.publicDownloadsEnabled},${data.poweredByEnabled},
        ${data.privacyPolicyUrl},${data.termsUrl},now())
      ON CONFLICT (application_id) DO UPDATE SET public_downloads_enabled=EXCLUDED.public_downloads_enabled,
        powered_by_enabled=EXCLUDED.powered_by_enabled, privacy_policy_url=EXCLUDED.privacy_policy_url,
        terms_url=EXCLUDED.terms_url, revision=application_distribution_configurations.revision+1,updated_at=now()
    `;
    await tx.$executeRaw`
      INSERT INTO application_version_policies (id,school_id,application_id,platform,minimum_supported_version_code,policy,updated_at)
      VALUES (gen_random_uuid(),${app.schoolId}::uuid,${app.id}::uuid,'ANDROID',${data.minimumSupportedVersionCode},${policy}::"ApplicationUpdatePolicy",now())
      ON CONFLICT (application_id,platform) DO UPDATE SET minimum_supported_version_code=EXCLUDED.minimum_supported_version_code,
        policy=EXCLUDED.policy,updated_at=now()
    `;
    await tx.applicationAuditEvent.create({ data: { applicationId: app.id, schoolId: app.schoolId, actorId: actor.userId,
      action: "DISTRIBUTION_POLICY_UPDATED", entityType: "ApplicationDistributionConfiguration", entityId: app.id,
      metadata: { publicDownloadsEnabled: data.publicDownloadsEnabled, minimumSupportedVersionCode: data.minimumSupportedVersionCode, policy },
    } });
    return successResponse({ ...data });
  });
}
