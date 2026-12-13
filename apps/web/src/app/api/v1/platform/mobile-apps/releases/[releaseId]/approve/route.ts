import { type NextRequest } from "next/server";
import { z } from "zod";
import { evaluateReleaseVerification, releaseDecisionSchema, type ReleaseVerificationResult } from "@arclivo/app-generator";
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
    const result = await withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId! }, async (tx) => {
      const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.approve" });
      if (!decision.allowed) throw Object.assign(new Error("Release approval denied."), { status: 403 });
      const rows = await tx.$queryRaw<Array<{ id: string; schoolId: string; applicationId: string; platform: "ANDROID" | "IPHONE_PWA"; status: string; lockVersion: number; verificationPassed: boolean; verificationResults: ReleaseVerificationResult[] }>>`
        SELECT id, school_id AS "schoolId", application_id AS "applicationId", platform, status,
          lock_version AS "lockVersion", verification_passed AS "verificationPassed", verification_results AS "verificationResults"
        FROM school_application_releases WHERE id = ${releaseId}::uuid FOR UPDATE
      `;
      const release = rows[0];
      if (!release) throw Object.assign(new Error("Release not found."), { status: 404 });
      if (release.lockVersion !== input.expectedLockVersion) throw Object.assign(new Error("Release changed; reload before approving."), { status: 409 });
      const evaluation = evaluateReleaseVerification(release.platform, release.verificationResults);
      if (release.status !== "PENDING_APPROVAL" || !release.verificationPassed || !evaluation.passed) {
        throw Object.assign(new Error("Only fully verified pending releases can be approved."), { status: 409 });
      }
      await tx.$executeRaw`UPDATE school_application_releases SET status = 'APPROVED', approved_at = now(),
        approved_by_user_id = ${actor.userId}::uuid, lock_version = lock_version + 1, updated_at = now()
        WHERE id = ${release.id}::uuid`;
      await tx.$executeRaw`INSERT INTO application_release_approvals
        (id, school_id, release_id, approved, decision_note, verification_hash, actor_user_id, created_at)
        VALUES (gen_random_uuid(), ${release.schoolId}::uuid, ${release.id}::uuid, TRUE, ${input.note ?? null},
          ${evaluation.verificationHash}, ${actor.userId}::uuid, now())`;
      await tx.$executeRaw`INSERT INTO application_release_history
        (id, school_id, application_id, release_id, from_status, to_status, actor_user_id, reason, created_at)
        VALUES (gen_random_uuid(), ${release.schoolId}::uuid, ${release.applicationId}::uuid, ${release.id}::uuid,
          'PENDING_APPROVAL', 'APPROVED', ${actor.userId}::uuid, ${input.note ?? null}, now())`;
      return { id: release.id, status: "APPROVED", lockVersion: release.lockVersion + 1 };
    });
    return successResponse(result);
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as Error & { status?: number }).status) : 400;
    return errorResponse("RELEASE_APPROVAL_FAILED", [403, 404, 409].includes(status) ? (error as Error).message : "Approval failed.", status);
  }
}
