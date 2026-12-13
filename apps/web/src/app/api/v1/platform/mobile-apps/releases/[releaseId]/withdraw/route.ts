import { type NextRequest } from "next/server";
import { z } from "zod";
import { releaseDecisionSchema } from "@arclivo/app-generator";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

export async function POST(request: NextRequest, context: { params: Promise<{ releaseId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { releaseId } = await context.params;
  if (!z.uuid().safeParse(releaseId).success) return errorResponse("INVALID_RELEASE", "Invalid release ID.", 400);
  try {
    const input = releaseDecisionSchema.parse(await request.json());
    if (!input.note) return errorResponse("WITHDRAWAL_REASON_REQUIRED", "A withdrawal reason is required.", 400);
    const result = await withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId! }, async (tx) => {
      const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.withdraw" });
      if (!decision.allowed) throw Object.assign(new Error("Release withdrawal denied."), { status: 403 });
      await tx.$queryRaw`
        SELECT app.id FROM school_applications app
        JOIN school_application_releases candidate ON candidate.application_id = app.id AND candidate.school_id = app.school_id
        WHERE candidate.id = ${releaseId}::uuid FOR UPDATE OF app
      `;
      const rows = await tx.$queryRaw<Array<{ id: string; schoolId: string; applicationId: string; platform: "ANDROID" | "IPHONE_PWA"; status: string; lockVersion: number; artifactId: string | null }>>`
        SELECT id, school_id AS "schoolId", application_id AS "applicationId", platform, status,
          lock_version AS "lockVersion", android_artifact_id AS "artifactId"
        FROM school_application_releases WHERE id = ${releaseId}::uuid FOR UPDATE
      `;
      const release = rows[0];
      if (!release) throw Object.assign(new Error("Release not found."), { status: 404 });
      if (release.lockVersion !== input.expectedLockVersion) throw Object.assign(new Error("Release changed; reload before withdrawing."), { status: 409 });
      if (["WITHDRAWN", "FAILED"].includes(release.status)) throw Object.assign(new Error("Release is already unavailable."), { status: 409 });
      await tx.$executeRaw`
        UPDATE application_distribution_configurations SET
          active_android_release_id = CASE WHEN active_android_release_id = ${release.id}::uuid THEN NULL ELSE active_android_release_id END,
          active_iphone_release_id = CASE WHEN active_iphone_release_id = ${release.id}::uuid THEN NULL ELSE active_iphone_release_id END,
          revision = revision + 1, updated_at = now()
        WHERE application_id = ${release.applicationId}::uuid AND school_id = ${release.schoolId}::uuid
      `;
      if (release.artifactId) await tx.$executeRaw`UPDATE android_build_artifacts SET released = FALSE
        WHERE id = ${release.artifactId}::uuid AND school_id = ${release.schoolId}::uuid`;
      await tx.$executeRaw`UPDATE school_application_releases SET status = 'WITHDRAWN', withdrawn_at = now(),
        withdrawal_reason = ${input.note}, lock_version = lock_version + 1, updated_at = now()
        WHERE id = ${release.id}::uuid`;
      await tx.$executeRaw`INSERT INTO application_release_history
        (id, school_id, application_id, release_id, from_status, to_status, actor_user_id, reason, created_at)
        VALUES (gen_random_uuid(), ${release.schoolId}::uuid, ${release.applicationId}::uuid, ${release.id}::uuid,
          ${release.status}::"ApplicationReleaseStatus", 'WITHDRAWN', ${actor.userId}::uuid, ${input.note}, now())`;
      return { id: release.id, status: "WITHDRAWN", lockVersion: release.lockVersion + 1 };
    });
    return successResponse(result);
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as Error & { status?: number }).status) : 400;
    return errorResponse("RELEASE_WITHDRAW_FAILED", [403, 404, 409].includes(status) ? (error as Error).message : "Withdrawal failed.", status);
  }
}
