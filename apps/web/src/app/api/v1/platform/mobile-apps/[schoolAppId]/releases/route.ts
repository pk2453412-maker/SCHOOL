import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { createReleaseSchema } from "@arclivo/app-generator";
import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, context: { params: Promise<{ schoolAppId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  if (!z.uuid().safeParse(schoolAppId).success) return errorResponse("INVALID_APPLICATION", "Invalid school application ID.", 400);
  const data = await withPlatformTransaction(getPrismaClient(), {
    userId: actor.userId, platformMembershipId: actor.platformMembershipId!,
  }, async (tx) => {
    const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.view" });
    if (!decision.allowed) return null;
    return tx.$queryRaw`
      SELECT id, release_identifier AS "releaseIdentifier", platform, status,
        version_name AS "versionName", version_code AS "versionCode", verification_passed AS "verificationPassed",
        scheduled_at AS "scheduledAt", approved_at AS "approvedAt", published_at AS "publishedAt",
        withdrawn_at AS "withdrawnAt", lock_version AS "lockVersion", created_at AS "createdAt"
      FROM school_application_releases
      WHERE application_id = ${schoolAppId}::uuid
      ORDER BY created_at DESC
    `;
  });
  return data === null ? errorResponse("FORBIDDEN", "Release access denied.", 403) : successResponse(data);
}

export async function POST(request: NextRequest, context: { params: Promise<{ schoolAppId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  if (!z.uuid().safeParse(schoolAppId).success) return errorResponse("INVALID_APPLICATION", "Invalid school application ID.", 400);
  try {
    const input = createReleaseSchema.parse(await request.json());
    const release = await withPlatformTransaction(getPrismaClient(), {
      userId: actor.userId, platformMembershipId: actor.platformMembershipId!,
    }, async (tx) => {
      const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.manage_releases" });
      if (!decision.allowed) throw Object.assign(new Error("Denied."), { status: 403 });
      const apps = await tx.$queryRaw<Array<{ schoolId: string; snapshot: unknown; assetVersion: number | null; manifest: unknown; startUrl: string | null; hostname: string | null }>>`
        SELECT sa.school_id AS "schoolId", sac.configuration_snapshot AS snapshot, pwa.asset_version AS "assetVersion",
          pwa.manifest_json AS manifest, pwa.start_url AS "startUrl", d.normalized_hostname AS hostname
        FROM school_applications sa
        JOIN school_application_configurations sac ON sac.application_id = sa.id AND sac.school_id = sa.school_id
        LEFT JOIN pwa_manifest_configurations pwa ON pwa.application_id = sa.id AND pwa.school_id = sa.school_id
        LEFT JOIN domains d ON d.school_id = sa.school_id AND d.is_primary AND d.is_active
          AND d.lifecycle_status = 'ACTIVE' AND d.routing_status = 'ACTIVE' AND d.verification_status = 'VERIFIED'
          AND d.certificate_status IN ('ACTIVE', 'ISSUED', 'RENEWING', 'EXPIRING')
        WHERE sa.id = ${schoolAppId}::uuid LIMIT 1
      `;
      const app = apps[0];
      if (!app) throw Object.assign(new Error("School application not found."), { status: 404 });
      await tx.$queryRaw`SELECT set_config('app.current_school_id', ${app.schoolId}, true)`;
      let artifactId: string | null = null;
      let pwaStartUrl: string | null = null;
      let pwaManifest: unknown = null;
      let pwaLogoAssetId: string | null = null;
      let buildSnapshot: unknown = null;
      if (input.platform === "ANDROID") {
        const builds = await tx.$queryRaw<Array<{ artifactId: string; snapshot: unknown }>>`
          SELECT a.id AS "artifactId", v.snapshot FROM android_builds b
          JOIN application_versions v ON v.id = b.version_id AND v.school_id = b.school_id AND v.application_id = b.application_id
          JOIN android_build_artifacts a ON a.build_id = b.id AND a.school_id = b.school_id
          WHERE b.id = ${input.androidBuildId}::uuid AND b.application_id = ${schoolAppId}::uuid
            AND b.school_id = ${app.schoolId}::uuid AND b.status = 'COMPLETED'
            AND a.version_code = ${input.versionCode} AND v.version_code = a.version_code
            AND a.version_name = ${input.versionName} AND v.version_name = a.version_name
          ORDER BY a.created_at DESC LIMIT 1
        `;
        artifactId = builds[0]?.artifactId ?? null;
        if (!artifactId) throw Object.assign(new Error("Completed build artifact not found for this school application and version."), { status: 409 });
        buildSnapshot = builds[0]?.snapshot;
      } else {
        if (!app.hostname || !app.startUrl || !/^\/app\/[a-z0-9-]+\/launch$/.test(app.startUrl) || !app.manifest || app.assetVersion !== input.pwaAssetVersion) {
          throw Object.assign(new Error("Generate the selected PWA asset version and verify the primary HTTPS domain first."), { status: 409 });
        }
        pwaStartUrl = new URL(app.startUrl, `https://${app.hostname}`).toString();
        pwaManifest = app.manifest;
        const profile = await tx.schoolProfile.findUnique({ where: { schoolId: app.schoolId }, select: { logoAssetId: true } });
        pwaLogoAssetId = profile?.logoAssetId ?? null;
        const previous = await tx.$queryRaw<Array<{ url: string }>>`
          SELECT immutable_snapshot->>'pwaStartUrl' AS url FROM school_application_releases
          WHERE application_id = ${schoolAppId}::uuid AND platform = 'IPHONE_PWA' AND published_at IS NOT NULL
          ORDER BY published_at DESC LIMIT 1
        `;
        if (previous[0]?.url && previous[0].url !== pwaStartUrl) {
          throw Object.assign(new Error("The installed PWA origin must be migrated before changing it."), { status: 409 });
        }
      }
      const id = randomUUID();
      const releaseIdentifier = `${input.platform.toLowerCase()}-${Date.now()}-${id.slice(0, 8)}`;
      const immutableSnapshot = { configuration: buildSnapshot ?? app.snapshot, release: input, pwaStartUrl, pwaManifest, pwaLogoAssetId, capturedAt: new Date().toISOString() };
      await tx.$executeRaw`
        INSERT INTO school_application_releases
          (id, release_identifier, school_id, application_id, platform, status, version_name, version_code,
           android_build_id, android_artifact_id, pwa_asset_version, release_notes, immutable_snapshot,
           created_by_user_id, created_at, updated_at)
        VALUES (${id}::uuid, ${releaseIdentifier}, ${app.schoolId}::uuid, ${schoolAppId}::uuid,
          ${input.platform}::"ApplicationPlatform", 'VALIDATING', ${input.versionName}, ${input.versionCode ?? null},
          ${input.androidBuildId ?? null}::uuid, ${artifactId}::uuid, ${input.pwaAssetVersion ?? null},
          ${JSON.stringify(input.releaseNotes)}::jsonb, ${JSON.stringify(immutableSnapshot)}::jsonb,
          ${actor.userId}::uuid, now(), now())
      `;
      await tx.$executeRaw`
        INSERT INTO application_release_history
          (id, school_id, application_id, release_id, from_status, to_status, actor_user_id, created_at)
        VALUES (gen_random_uuid(), ${app.schoolId}::uuid, ${schoolAppId}::uuid, ${id}::uuid,
          'DRAFT', 'VALIDATING', ${actor.userId}::uuid, now())
      `;
      return { id, releaseIdentifier, status: "VALIDATING" as const };
    });
    return successResponse(release, 201);
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as Error & { status?: number }).status) : 400;
    return errorResponse("RELEASE_CREATE_FAILED", status === 404 || status === 409 || status === 403 ? (error as Error).message : "Release creation failed.", status);
  }
}
