import { type NextRequest } from "next/server";
import { schoolApplicationPatchSchema, schoolAppConfigSchema } from "@arclivo/app-generator";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;

  try {
    const result = await withPlatformTransaction(
      getPrismaClient(),
      { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      async (tx) => {
        const decision = await authorizePlatformPermissionInTransaction(tx, {
          actor,
          permission: "platform.mobile.view",
        });
        if (!decision.allowed) throw Object.assign(new Error("Denied."), { status: 403 });
        await tx.$queryRaw`SELECT set_config('app.mobile_app_directory_read', 'enabled', true)`;
        return tx.schoolApplication.findUnique({
          where: { id: schoolAppId },
          include: {
            school: { select: { id: true, name: true, schoolCode: true, slug: true, status: true } },
            branding: true,
            configuration: true,
            features: true,
            identifier: true,
            versions: { orderBy: { versionCode: "desc" } },
            pwaManifest: true,
            androidBuilds: { orderBy: { createdAt: "desc" }, take: 50 },
          },
        });
      },
    );
    if (!result) return errorResponse("NOT_FOUND", "School application not found.", 404);
    return successResponse(result);
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as Error & { status?: number }).status) : 500;
    return errorResponse("MOBILE_APP_LOAD_FAILED", error instanceof Error ? error.message : "Failed to load application.", status);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;

  try {
    const input = schoolApplicationPatchSchema.parse(await request.json());
    const result = await withPlatformTransaction(
      getPrismaClient(),
      { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      async (tx) => {
        const decision = await authorizePlatformPermissionInTransaction(tx, {
          actor,
          permission: "platform.mobile.manage",
        });
        if (!decision.allowed) throw Object.assign(new Error("Denied."), { status: 403 });

        const application = await tx.schoolApplication.findUnique({ where: { id: schoolAppId } });
        if (!application) throw Object.assign(new Error("School application not found."), { status: 404 });

        await tx.schoolApplication.update({
          where: { id: schoolAppId },
          data: {
            applicationName: input.applicationName,
            shortName: input.shortName,
            description: input.description,
          },
        });
        await tx.schoolApplicationBranding.update({
          where: { applicationId: schoolAppId },
          data: {
            primaryColor: input.primaryColor,
            secondaryColor: input.secondaryColor,
            backgroundColor: input.backgroundColor,
            darkThemeEnabled: input.darkThemeEnabled,
            supportEmail: input.supportEmail,
            supportPhone: input.supportPhone,
            brandingVersion: { increment: 1 },
          },
        });
        return tx.schoolApplication.findUnique({
          where: { id: schoolAppId },
          include: { school: true, identifier: true, branding: true, configuration: true, features: true },
        });
      },
    );
    return successResponse(result);
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as Error & { status?: number }).status) : 400;
    return errorResponse("MOBILE_APP_UPDATE_FAILED", error instanceof Error ? error.message : "Invalid update.", status);
  }
}
