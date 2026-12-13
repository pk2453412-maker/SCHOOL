import { createHmac } from "node:crypto";
import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getVerifiedSchoolActorWithSession } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

const payloadSchema = z.object({
  androidPackage: z.string().regex(/^com\.arclivolabs\.school\.[a-z0-9]+$/),
  versionCode: z.number().int().min(1).max(2_100_000_000),
}).strict();

export async function POST(request: Request) {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified || verified.authMode !== "BEARER") return errorResponse("UNAUTHENTICATED", "Mobile authentication required.", 401);
  const payload = payloadSchema.safeParse(await request.json().catch(() => null));
  if (!payload.success) return errorResponse("INVALID_ACTIVATION", "Invalid app identity.", 400);
  const secret = process.env.MOBILE_APP_USAGE_HMAC_KEY;
  if (!secret || secret.length < 32) return errorResponse("METRICS_UNAVAILABLE", "Activation reporting is unavailable.", 503);
  const { actor } = verified;
  const accepted = await withTenantTransaction(getPrismaClient(), {
    schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId,
  }, async tx => {
    const [release] = await tx.$queryRaw<Array<{ id: string; applicationId: string }>>`
      SELECT r.id, r.application_id AS "applicationId"
      FROM school_application_releases r
      JOIN application_identifiers i ON i.application_id=r.application_id AND i.school_id=r.school_id
      WHERE r.school_id=${actor.schoolId}::uuid AND r.platform='ANDROID' AND r.published_at IS NOT NULL
        AND i.android_package=${payload.data.androidPackage} AND r.version_code=${payload.data.versionCode}
      LIMIT 1
    `;
    if (!release) return false;
    const observations = [
      { kind: "FIRST_AUTHENTICATED_ACTIVATION", period: "first" },
      { kind: "AUTHENTICATED_VERSION_USAGE", period: "version-" + payload.data.versionCode },
    ] as const;
    for (const observation of observations) {
      const digest = createHmac("sha256", secret).update([actor.schoolId, release.applicationId, actor.userId, observation.period].join(":")).digest("hex");
      const id = digest.slice(0, 8) + "-" + digest.slice(8, 12) + "-4" + digest.slice(13, 16) + "-8" + digest.slice(17, 20) + "-" + digest.slice(20, 32);
      const inserted = await tx.$executeRaw`
        INSERT INTO application_installation_events (id,school_id,application_id,platform,observed_event,version_code)
        VALUES (${id}::uuid,${actor.schoolId}::uuid,${release.applicationId}::uuid,'ANDROID',${observation.kind},${payload.data.versionCode})
        ON CONFLICT (id) DO NOTHING
      `;
      if (inserted && observation.kind === "FIRST_AUTHENTICATED_ACTIVATION") {
        await tx.$executeRaw`
          INSERT INTO application_download_events (id,school_id,application_id,release_id,event_type,platform)
          VALUES (gen_random_uuid(),${actor.schoolId}::uuid,${release.applicationId}::uuid,${release.id}::uuid,'FIRST_AUTHENTICATED_ACTIVATION','ANDROID')
        `;
      }
    }
    return true;
  });
  return accepted ? successResponse({ observed: true }) : errorResponse("APP_UNAVAILABLE", "App identity unavailable for this account.", 404);
}
