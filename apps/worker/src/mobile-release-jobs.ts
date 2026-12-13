import { checkApkIntegrity } from "@arclivo/app-generator/apk-integrity";
import type { Queue } from "bullmq";
import { getPrismaClient } from "@arclivo/database/client";
import { activateApprovedSchoolAppRelease } from "@arclivo/database/mobile-app-publication";
import { withPlatformTransaction } from "@arclivo/database/tenant";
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
        const actor = { userId: release.userId, platformMembershipId: release.membershipId, twoFactorVerifiedAt: release.factorAt };
        const permission = await authorizePlatformPermissionInTransaction(tx, {
          actor, permission: "platform.mobile.publish", scheduledAuthorizationTime: release.authorizedAt,
        });
        if (!permission.allowed) return;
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
