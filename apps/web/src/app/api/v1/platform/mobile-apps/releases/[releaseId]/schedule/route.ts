import { z } from "zod";
import { releaseScheduleSchema } from "@arclivo/app-generator/releases";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

export async function POST(request: Request, context: { params: Promise<{ releaseId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor?.platformMembershipId) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  if (!actor.twoFactorVerifiedAt) return errorResponse("FACTOR_REQUIRED", "Verify your second factor before scheduling.", 403);
  const { releaseId } = await context.params;
  const input = releaseScheduleSchema.safeParse(await request.json().catch(() => null));
  if (!input.success || !z.uuid().safeParse(releaseId).success) return errorResponse("INVALID_SCHEDULE", "Invalid release schedule.", 400);
  if (!process.env.REDIS_URL) return errorResponse("SCHEDULER_UNAVAILABLE", "Release scheduling is unavailable.", 503);
  const when = new Date(input.data.scheduledAt);
  if (when.getTime() <= Date.now()) return errorResponse("INVALID_SCHEDULE", "Choose a future release time.", 400);

  return withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId }, async tx => {
    const permission = await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.publish" });
    if (!permission.allowed) return errorResponse("FORBIDDEN", "Release scheduling denied.", 403);
    const changed = await tx.$executeRaw`
      WITH scheduled AS (
        UPDATE school_application_releases SET status='SCHEDULED', scheduled_at=${when}, scheduled_by_user_id=${actor.userId}::uuid,
          scheduled_by_membership_id=${actor.platformMembershipId}::uuid, schedule_authorized_at=now(),
          schedule_two_factor_at=${actor.twoFactorVerifiedAt}, lock_version=lock_version+1, updated_at=now()
        WHERE id=${releaseId}::uuid AND status='APPROVED' AND verification_passed AND lock_version=${input.data.expectedLockVersion}
        RETURNING id, school_id, application_id
      )
      INSERT INTO application_release_history (id,school_id,application_id,release_id,from_status,to_status,actor_user_id,reason)
      SELECT gen_random_uuid(), school_id,application_id,id,'APPROVED','SCHEDULED',${actor.userId}::uuid,${input.data.note ?? null}
      FROM scheduled
    `;
    if (!changed) return errorResponse("RELEASE_CONFLICT", "Only an unchanged approved release can be scheduled.", 409);
    return successResponse({ id: releaseId, status: "SCHEDULED", scheduledAt: when, lockVersion: input.data.expectedLockVersion + 1 });
  });
}
