import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import { generatePwaManifest, schoolAppConfigSchema } from "@arclivo/app-generator";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

const batchInput = z.object({
  mode: z.enum(["preview", "prepare"]),
  batch: z.uuid(),
  applicationIds: z.array(z.uuid()).max(50).default([]),
  activeSubscriptionOnly: z.boolean().default(true),
  installedVersion: z.string().max(32).optional(),
  version: z.string().max(32).regex(/^\d+\.\d+\.\d+$/),
  revision: z.string().regex(/^[a-f0-9]{40}$/),
  platforms: z.array(z.enum(["ANDROID", "IPHONE_PWA"])).min(1).max(2),
  notes: z.array(z.string().trim().min(1).max(300)).max(30).default([]),
}).strict();

function bulkPermission(tx: Prisma.TransactionClient, actor: NonNullable<Awaited<ReturnType<typeof getVerifiedPlatformActor>>>) {
  return authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.bulk_update" });
}

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor?.platformMembershipId) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const parsed = batchInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("INVALID_BATCH", "Invalid school rollout settings.", 400);
  const input = parsed.data;
  if (input.mode === "prepare" && (!process.env.REDIS_URL || process.env.MOBILE_MASTER_SOURCE_REVISION !== input.revision)) {
    return errorResponse("REVISION_UNAVAILABLE", "The selected source revision has not been configured for the build worker.", 409);
  }
  return withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId }, async tx => {
    if (!(await bulkPermission(tx, actor)).allowed) return errorResponse("FORBIDDEN", "Bulk release preparation denied.", 403);
    await tx.$queryRaw`SELECT set_config('app.mobile_app_directory_read', 'enabled', true)`;
    const found = await tx.$queryRaw<Array<{ id: string; schoolId: string; name: string }>>`
      SELECT a.id,a.school_id AS "schoolId",s.name FROM school_applications a
      JOIN schools s ON s.id=a.school_id AND s.status IN ('ACTIVE','TRIAL')
      JOIN school_application_configurations c ON c.application_id=a.id AND c.school_id=a.school_id
      WHERE a.status NOT IN ('SUSPENDED','ARCHIVED')
        AND (${!input.applicationIds.length} OR a.id IN (SELECT value::uuid FROM jsonb_array_elements_text(${JSON.stringify(input.applicationIds)}::jsonb)))
        AND (${!input.installedVersion} OR c.application_version=${input.installedVersion ?? null})
        AND (${!input.activeSubscriptionOnly} OR EXISTS (
          SELECT 1 FROM school_subscriptions sub WHERE sub.school_id=s.id AND sub.status='ACTIVE' AND sub.current_period_end>now()
        ))
      ORDER BY a.id LIMIT 51
    `;
    if (found.length > 50) return errorResponse("BATCH_TOO_LARGE", "Select up to 50 eligible schools per rollout.", 400);
    if (input.mode === "preview") return successResponse({ batch: input.batch, schools: found });
    const requested = [...new Set(input.platforms)];
    for (const school of found) {
      await tx.$queryRaw`SELECT id FROM school_applications WHERE id=${school.id}::uuid FOR UPDATE`;
      const [rollout] = await tx.$queryRaw<Array<{ id: string }>>`
        INSERT INTO application_rollouts (id,school_id,application_id,batch_id,target_source_revision,status,release_notes,created_by_user_id)
        VALUES (gen_random_uuid(),${school.schoolId}::uuid,${school.id}::uuid,${input.batch}::uuid,${input.revision},'PREPARING',${JSON.stringify(input.notes)}::jsonb,${actor.userId}::uuid)
        ON CONFLICT (batch_id, application_id) DO NOTHING RETURNING id
      `;
      if (!rollout) continue;
      await tx.$queryRaw`SELECT set_config('app.current_school_id', ${school.schoolId}, true)`;
      const app = await tx.schoolApplication.findUnique({ where: { id: school.id }, include: {
        identifier: true, configuration: true, branding: true, pwaManifest: true, school: true, features: { where: { enabled: true } },
        versions: { orderBy: { versionCode: "desc" }, take: 1 },
      } });
      const domain = await tx.domain.findFirst({ where: {
        schoolId: school.schoolId, isPrimary: true, isActive: true, lifecycleStatus: "ACTIVE", routingStatus: "ACTIVE",
        verificationStatus: "VERIFIED", certificateStatus: { in: ["ACTIVE", "ISSUED", "RENEWING", "EXPIRING"] },
      }, select: { normalizedHostname: true } });
      const nextCode = (app?.versions[0]?.versionCode ?? 0) + 1;
      const config = schoolAppConfigSchema.safeParse({
        ...(app?.configuration?.configurationSnapshot as object ?? {}), version: input.version, versionCode: nextCode,
        appName: app?.applicationName, shortName: app?.shortName, androidPackage: app?.identifier?.androidPackage,
        primaryColor: app?.branding?.primaryColor, secondaryColor: app?.branding?.secondaryColor, backgroundColor: app?.branding?.backgroundColor,
        features: app?.features.map(feature => feature.featureKey) ?? [],
      });
      for (const platform of requested) {
        let releaseId: string | null = null;
        let androidBuildId: string | null = null;
        let status = "BLOCKED";
        if (app?.identifier && domain && config.success && nextCode <= 2_100_000_000) {
          if (platform === "ANDROID") {
            const version = await tx.applicationVersion.create({ data: { schoolId: school.schoolId, applicationId: school.id,
              versionName: input.version, versionCode: nextCode, snapshot: config.data,
              brandingVersion: app.branding?.brandingVersion ?? 1, configurationRevision: app.configuration?.configurationRevision ?? 1,
            } });
            const build = await tx.androidBuild.create({ data: { schoolId: school.schoolId, applicationId: school.id, versionId: version.id,
              status: "QUEUED", sourceCommit: input.revision,
              snapshotHash: createHash("sha256").update(JSON.stringify(version.snapshot)).digest("hex"),
            } });
            const jobId = randomUUID();
            await tx.applicationBuildJob.create({ data: { id: jobId, schoolId: school.schoolId, applicationId: school.id,
              androidBuildId: build.id, buildType: "ANDROID", queueName: "arclivo-mobile-app-builds", status: "QUEUED",
              idempotencyKey: "rollout-" + rollout.id, payloadJson: { schoolId: school.schoolId, applicationId: school.id, buildId: build.id, versionId: version.id, jobId },
            } });
            androidBuildId = build.id;
            status = "QUEUED";
          } else {
            const manifest = generatePwaManifest(config.data, app.identifier.pwaStableId, app.school.slug);
            const url = "https://" + domain.normalizedHostname + manifest.start_url;
            const [earlier] = await tx.$queryRaw<Array<{ url: string | null; number: number }>>`
              SELECT max(pwa_asset_version)::integer AS number, max(immutable_snapshot->>'pwaStartUrl') FILTER (WHERE published_at IS NOT NULL) AS url
              FROM school_application_releases WHERE application_id=${school.id}::uuid AND platform='IPHONE_PWA'
            `;
            if (!earlier?.url || earlier.url === url) {
              const assetVersion = Math.max(earlier?.number ?? 0, app.pwaManifest?.assetVersion ?? 0) + 1;
              const profile = await tx.schoolProfile.findUnique({ where: { schoolId: school.schoolId }, select: { logoAssetId: true } });
              const snapshot = JSON.stringify({ configuration: config.data, pwaManifest: manifest, pwaStartUrl: url,
                pwaLogoAssetId: profile?.logoAssetId ?? null, targetSourceRevision: input.revision });
              releaseId = randomUUID();
              await tx.$executeRaw`
                INSERT INTO school_application_releases (id,release_identifier,school_id,application_id,platform,status,version_name,
                  pwa_asset_version,release_notes,immutable_snapshot,created_by_user_id,updated_at)
                VALUES (${releaseId}::uuid,${"iphone-rollout-" + releaseId},${school.schoolId}::uuid,${school.id}::uuid,'IPHONE_PWA','VALIDATING',
                  ${input.version},${assetVersion},${JSON.stringify(input.notes)}::jsonb,${snapshot}::jsonb,${actor.userId}::uuid,now())
              `;
              await tx.$executeRaw`
                INSERT INTO application_release_history (id,school_id,application_id,release_id,to_status,actor_user_id,reason)
                VALUES (gen_random_uuid(),${school.schoolId}::uuid,${school.id}::uuid,${releaseId}::uuid,'VALIDATING',${actor.userId}::uuid,'Bulk update')
              `;
              status = "VALIDATING";
            } else {
              status = "ORIGIN_CHANGE_BLOCKED";
            }
          }
        }
        await tx.$executeRaw`
          INSERT INTO application_rollout_targets (id,school_id,rollout_id,platform,status,release_id,android_build_id,updated_at)
          VALUES (gen_random_uuid(),${school.schoolId}::uuid,${rollout.id}::uuid,${platform}::"ApplicationPlatform",${status},${releaseId}::uuid,${androidBuildId}::uuid,now())
        `;
      }
      await tx.applicationAuditEvent.create({ data: { schoolId: school.schoolId, applicationId: school.id, actorId: actor.userId,
        action: "ROLLOUT_PREPARED", entityType: "ApplicationRollout", entityId: rollout.id, metadata: { batch: input.batch, revision: input.revision } } });
    }
    return successResponse({ batch: input.batch, schools: found, platforms: requested }, 202);
  }, { timeout: 30_000 });
}

const batchIdSchema = z.uuid();

export async function GET(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor?.platformMembershipId) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const batch = batchIdSchema.safeParse(new URL(request.url).searchParams.get("batch"));
  if (!batch.success) return errorResponse("INVALID_BATCH", "Invalid rollout batch.", 400);
  return withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId }, async tx => {
    if (!(await bulkPermission(tx, actor)).allowed) return errorResponse("FORBIDDEN", "Bulk release access denied.", 403);
    await tx.$queryRaw`SELECT set_config('app.mobile_app_directory_read', 'enabled', true)`;
    return successResponse(await tx.$queryRaw`
      SELECT s.name AS "schoolName", a.application_id AS "applicationId", t.platform, b.id AS "buildId", r.id AS "releaseId",
        COALESCE(r.status::text,b.status::text,t.status) AS status
      FROM application_rollouts a JOIN application_rollout_targets t ON t.rollout_id=a.id AND t.school_id=a.school_id
      JOIN schools s ON s.id=a.school_id LEFT JOIN android_builds b ON b.id=t.android_build_id AND b.school_id=t.school_id
      LEFT JOIN school_application_releases r ON r.id=t.release_id AND r.school_id=t.school_id
      WHERE a.batch_id=${batch.data}::uuid ORDER BY s.name,t.platform
    `);
  });
}

export async function PATCH(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor?.platformMembershipId) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const batch = batchIdSchema.safeParse(new URL(request.url).searchParams.get("batch"));
  if (!batch.success) return errorResponse("INVALID_BATCH", "Invalid rollout batch.", 400);
  return withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId }, async tx => {
    if (!(await bulkPermission(tx, actor)).allowed) return errorResponse("FORBIDDEN", "Bulk release cancellation denied.", 403);
    const cancelled = await tx.$queryRaw<Array<{ id: string }>>`
      UPDATE android_builds b SET status='CANCELLED',updated_at=now(),build_completed_at=now()
      FROM application_rollouts a JOIN application_rollout_targets t ON t.rollout_id=a.id AND t.school_id=a.school_id
      WHERE a.batch_id=${batch.data}::uuid AND b.school_id=t.school_id AND b.id=t.android_build_id AND b.status='QUEUED'
      RETURNING b.id
    `;
    for (const build of cancelled) {
      await tx.applicationBuildJob.updateMany({ where: { androidBuildId: build.id, status: "QUEUED" },
        data: { status: "CANCELLED", completedAt: new Date() } });
    }
    return successResponse({ cancelledPendingAndroidJobs: cancelled.length });
  });
}
