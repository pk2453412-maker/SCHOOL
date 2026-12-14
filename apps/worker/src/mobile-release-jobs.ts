import { checkApkIntegrity, openVerifiedApk } from "@arclivo/app-generator/apk-integrity";
import { rm } from "node:fs/promises";
import path from "node:path";
import type { Queue } from "bullmq";
import { getPrismaClient } from "@arclivo/database/client";
import { activateApprovedSchoolAppRelease } from "@arclivo/database/mobile-app-publication";
import { withPlatformTransaction, withTenantTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";

export async function dispatchQueuedSchoolRollouts(queue: Queue) {
  const jobs = await getPrismaClient().$transaction(async tx => {
    await tx.$queryRaw`SELECT set_config('app.mobile_rollout_dispatcher', 'queued', true)`;
    return tx.$queryRaw<Array<{ id: string; payload: Record<string, unknown> }>>`
      SELECT j.id, j.payload_json AS payload FROM application_build_jobs j
      JOIN application_rollout_targets t ON t.android_build_id=j.android_build_id AND t.school_id=j.school_id
      WHERE j.status='QUEUED' AND j.queue_name='arclivo-mobile-app-builds'
      ORDER BY j.created_at,j.id LIMIT 50
    `;
  });
  await queue.addBulk(jobs.map(job => ({
    name: "mobile-app.build-android",
    data: job.payload,
    opts: { jobId: job.id, attempts: 2, backoff: { type: "exponential", delay: 30_000 } },
  })));
}

export async function publishScheduledSchoolReleases() {
  const prisma = getPrismaClient();
  const due = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT set_config('app.mobile_release_scheduler', 'due', true)`;
    return tx.$queryRaw<Array<{ id: string; userId: string; membershipId: string; lockVersion: number; authorizedAt: Date; factorAt: Date }>>`
      SELECT id, scheduled_by_user_id AS "userId", scheduled_by_membership_id AS "membershipId", lock_version AS "lockVersion",
        schedule_authorized_at AS "authorizedAt", schedule_two_factor_at AS "factorAt"
      FROM school_application_releases WHERE status='SCHEDULED' AND scheduled_at<=now()
      ORDER BY updated_at, id LIMIT 10
    `;
  });
  for (const release of due) {
    try {
      await withPlatformTransaction(prisma, { userId: release.userId, platformMembershipId: release.membershipId }, async tx => {
        const permission = await authorizePlatformPermissionInTransaction(tx, {
          actor: { userId: release.userId, platformMembershipId: release.membershipId, twoFactorVerifiedAt: release.factorAt },
          permission: "platform.mobile_apps.publish_release",
          scheduledAuthorizationTime: release.authorizedAt,
        });
        const actor = { userId: release.userId, platformMembershipId: release.membershipId, twoFactorVerifiedAt: release.factorAt };
        const legacyPermission = permission.allowed
          ? permission
          : await authorizePlatformPermissionInTransaction(tx, {
              actor,
              permission: "platform.mobile.publish",
              scheduledAuthorizationTime: release.authorizedAt,
            });
        if (!legacyPermission.allowed) return;
        try {
          await activateApprovedSchoolAppRelease(tx, { releaseId: release.id, expectedLockVersion: release.lockVersion,
            actorUserId: actor.userId, scheduled: true, note: "Scheduled publication" }, checkApkIntegrity);
        } catch (error) {
          if (!(error instanceof Error) || !("status" in error) || error.status !== 409) throw error;
          await tx.$executeRaw`
            WITH failed AS (
              UPDATE school_application_releases SET status='FAILED', lock_version=lock_version+1, updated_at=now()
              WHERE id=${release.id}::uuid AND lock_version=${release.lockVersion} AND status='SCHEDULED'
              RETURNING id,school_id,application_id
            )
            INSERT INTO application_release_history (id,school_id,application_id,release_id,from_status,to_status,actor_user_id,reason)
            SELECT gen_random_uuid(),school_id,application_id,id,'SCHEDULED','FAILED',${actor.userId}::uuid,${error.message}
            FROM failed
          `;
        }
      });
    } catch {
      console.error("Scheduled school app release could not be processed.");
    }
  }
}

export async function verifyPublishedAndroidArtifacts() {
  const prisma = getPrismaClient();
  const published = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT set_config('app.mobile_release_scheduler', 'due', true)`;
    return tx.$queryRaw<Array<{ schoolId: string; applicationId: string; releaseId: string; relativePath: string; fileSizeBytes: bigint; sha256: string }>>`
      SELECT a.school_id AS "schoolId", r.application_id AS "applicationId", r.id AS "releaseId",
        a.relative_path AS "relativePath", a.file_size_bytes AS "fileSizeBytes", a.sha256
      FROM application_distribution_configurations dc
      JOIN school_application_releases r ON r.id = dc.active_android_release_id AND r.school_id = dc.school_id AND r.status = 'PUBLISHED'
      JOIN android_build_artifacts a ON a.id = r.android_artifact_id AND a.school_id = r.school_id
      LIMIT 100
    `;
  }).catch(() => []);

  for (const item of published) {
    const ok = await checkApkIntegrity(item).catch(() => false);
    if (!ok) {
      await withTenantTransaction(prisma, { schoolId: item.schoolId }, async tx => {
        await tx.$executeRaw`
          INSERT INTO application_audit_events (id, school_id, application_id, action, entity_type, entity_id, metadata)
          VALUES (gen_random_uuid(), ${item.schoolId}::uuid, ${item.applicationId}::uuid, 'PUBLISHED_ARTIFACT_INTEGRITY_FAILED', 'SchoolApplicationRelease', ${item.releaseId}, '{"severity":"CRITICAL"}'::jsonb)
        `;
      }).catch(() => undefined);
    }
  }
}

export async function cleanupExpiredHistoricalArtifacts() {
  const prisma = getPrismaClient();
  const candidates = await prisma.$transaction(async tx => {
    await tx.$queryRaw`SELECT set_config('app.mobile_release_scheduler', 'due', true)`;
    return tx.$queryRaw<Array<{ id: string; schoolId: string; relativePath: string; fileSizeBytes: bigint; sha256: string }>>`
      SELECT a.id, a.school_id AS "schoolId", a.relative_path AS "relativePath", a.file_size_bytes AS "fileSizeBytes", a.sha256
      FROM android_build_artifacts a
      LEFT JOIN application_distribution_configurations dc ON dc.school_id = a.school_id
      LEFT JOIN school_application_releases r ON r.android_artifact_id = a.id AND r.status NOT IN ('WITHDRAWN', 'FAILED')
      WHERE a.released = FALSE
        AND r.id IS NULL
        AND a.created_at < now() - make_interval(days => COALESCE(dc.retention_days, 365))
      ORDER BY a.created_at ASC
      LIMIT 25
    `;
  }).catch(() => []);

  const root = path.resolve(process.env.MOBILE_ARTIFACT_ROOT ?? "../../storage/app-artifacts");
  for (const item of candidates) {
    const verified = await openVerifiedApk(item).catch(() => null);
    if (verified) await verified.handle.close().catch(() => undefined);
    const match = /^app-artifacts\/([a-f0-9-]{36})\/android\/([a-f0-9-]{36})\/school-app\.apk$/i.exec(item.relativePath);
    if (!match || match[1] !== item.schoolId) continue;
    const artifactDir = path.join(root, match[1], "android", match[2]!);
    await rm(artifactDir, { recursive: true, force: true }).catch(() => undefined);
  }
}
