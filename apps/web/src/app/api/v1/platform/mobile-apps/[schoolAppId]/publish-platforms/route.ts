import { z } from "zod";
import { checkApkIntegrity } from "@arclivo/app-generator/apk-integrity";
import { getPrismaClient } from "@arclivo/database/client";
import { activateApprovedSchoolAppRelease } from "@arclivo/database/mobile-app-publication";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

const selection = z.object({
  android: z.object({ id: z.uuid(), lockVersion: z.number().int().nonnegative() }).strict(),
  iphone: z.object({ id: z.uuid(), lockVersion: z.number().int().nonnegative() }).strict(),
}).strict();

export async function POST(request: Request, context: { params: Promise<{ schoolAppId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor?.platformMembershipId) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  const input = selection.safeParse(await request.json().catch(() => null));
  if (!input.success || !z.uuid().safeParse(schoolAppId).success) return errorResponse("INVALID_SELECTION", "Choose an Android and iPhone release.", 400);
  const { android, iphone } = input.data;
  try {
    const result = await withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId }, async tx => {
      const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.publish" });
      if (!decision.allowed) throw Object.assign(new Error("Release publication denied."), { status: 403 });
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM school_application_releases WHERE application_id=${schoolAppId}::uuid AND
          ((platform='ANDROID' AND id=${android.id}::uuid) OR (platform='IPHONE_PWA' AND id=${iphone.id}::uuid))
      `;
      if (rows.length !== 2) throw Object.assign(new Error("Both releases must belong to this school application."), { status: 409 });
      const releases = [];
      for (const release of [android, iphone]) {
        releases.push(await activateApprovedSchoolAppRelease(tx, { releaseId: release.id, expectedLockVersion: release.lockVersion,
          actorUserId: actor.userId, note: "Both platforms published together" }, checkApkIntegrity));
      }
      return { status: "PUBLISHED", releases };
    }, { timeout: 30_000 });
    return successResponse(result);
  } catch (error) {
    if (error instanceof Error && "status" in error && (error.status === 403 || error.status === 409)) {
      return errorResponse("PUBLICATION_FAILED", error.message, error.status);
    }
    return errorResponse("PUBLICATION_FAILED", "The selected releases could not be published.", 500);
  }
}
