import { type NextRequest } from "next/server";
import { z } from "zod";
import { releaseDecisionSchema } from "@arclivo/app-generator";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { checkApkIntegrity } from "@arclivo/app-generator/apk-integrity";
import { activateApprovedSchoolAppRelease } from "@arclivo/database/mobile-app-publication";

export async function POST(request: NextRequest, context: { params: Promise<{ releaseId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { releaseId } = await context.params;
  if (!z.uuid().safeParse(releaseId).success) return errorResponse("INVALID_RELEASE", "Invalid release ID.", 400);
  try {
    const input = releaseDecisionSchema.parse(await request.json());
    const result = await withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId! }, async (tx) => {
      const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.publish" });
      if (!decision.allowed) throw Object.assign(new Error("Release publication denied."), { status: 403 });
      return activateApprovedSchoolAppRelease(tx, { releaseId, actorUserId: actor.userId, ...input }, checkApkIntegrity);
    });
    return successResponse(result);
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as Error & { status?: number }).status) : 400;
    return errorResponse("RELEASE_PUBLISH_FAILED", [403, 404, 409].includes(status) ? (error as Error).message : "Publication failed.", status);
  }
}
