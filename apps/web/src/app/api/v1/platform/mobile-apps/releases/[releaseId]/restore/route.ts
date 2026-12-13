import { z } from "zod";
import { releaseDecisionSchema } from "@arclivo/app-generator/releases";
import { checkApkIntegrity } from "@arclivo/app-generator/apk-integrity";
import { getPrismaClient } from "@arclivo/database/client";
import { activateApprovedSchoolAppRelease } from "@arclivo/database/mobile-app-publication";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

export async function POST(request: Request, context: { params: Promise<{ releaseId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor?.platformMembershipId) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { releaseId } = await context.params;
  const input = releaseDecisionSchema.safeParse(await request.json().catch(() => null));
  if (!input.success || !input.data.note?.trim() || !z.uuid().safeParse(releaseId).success) {
    return errorResponse("REVIEW_REQUIRED", "Record the PWA compatibility review before restoring.", 400);
  }
  try {
    const restored = await withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId }, async tx => {
      const publish = await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.publish" });
      const approve = await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.approve" });
      if (!publish.allowed || !approve.allowed) throw Object.assign(new Error("PWA restoration denied."), { status: 403 });
      return activateApprovedSchoolAppRelease(tx, { releaseId, expectedLockVersion: input.data.expectedLockVersion,
        actorUserId: actor.userId, restorePwa: true, note: input.data.note }, checkApkIntegrity);
    });
    return successResponse(restored);
  } catch (error) {
    if (error instanceof Error && "status" in error && (error.status === 403 || error.status === 409)) {
      return errorResponse("RESTORE_FAILED", error.message, error.status);
    }
    return errorResponse("RESTORE_FAILED", "Could not restore the selected PWA.", 500);
  }
}
