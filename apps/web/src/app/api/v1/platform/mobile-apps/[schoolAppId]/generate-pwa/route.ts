import { randomUUID, createHash } from "node:crypto";
import { type NextRequest } from "next/server";
import { generatePwaManifest } from "@arclivo/app-generator";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ schoolAppId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;

  try {
    const manifest = await withPlatformTransaction(
      getPrismaClient(),
      { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      async (tx) => {
        const decision = await authorizePlatformPermissionInTransaction(tx, {
          actor,
          permission: "platform.mobile.manage",
        });
        if (!decision.allowed) throw Object.assign(new Error("Denied."), { status: 403 });

        await tx.$queryRaw`SELECT set_config('app.mobile_app_directory_read', 'enabled', true)`;
        const application = await tx.schoolApplication.findUnique({
          where: { id: schoolAppId },
          include: {
            school: true,
            identifier: true,
            configuration: true,
            branding: true,
            features: true,
          },
        });
        if (!application?.identifier || !application.configuration) {
          throw Object.assign(new Error("Application identity and configuration must be complete."), { status: 409 });
        }
        const config = application.configuration.configurationSnapshot as {
          schoolId: string;
          applicationId: string;
          appName: string;
          shortName: string;
          androidPackage: string;
          version: string;
          versionCode: number;
          primaryColor: string;
          secondaryColor: string;
          backgroundColor: string;
          apiBaseUrl: string;
          startUrl: string;
          features: string[];
        };
        const stableId = application.identifier.pwaStableId;
        const generated = generatePwaManifest(config as never, stableId, application.school.slug);
        const existingAssetVersion =
          (await tx.pWAManifestConfiguration.findUnique({ where: { applicationId: schoolAppId } }))?.assetVersion ?? 0;
        const assetVersion = existingAssetVersion + 1;
        const manifestJson = { ...generated, version: assetVersion };
        const result = await tx.pWAManifestConfiguration.upsert({
          where: { applicationId: schoolAppId },
          create: {
            id: randomUUID(),
            schoolId: application.schoolId,
            applicationId: schoolAppId,
            stableId,
            name: generated.name,
            shortName: generated.short_name,
            startUrl: generated.start_url,
            scope: generated.scope,
            themeColor: generated.theme_color,
            backgroundColor: generated.background_color,
            assetVersion,
            manifestJson,
          },
          update: {
            name: generated.name,
            shortName: generated.short_name,
            startUrl: generated.start_url,
            scope: generated.scope,
            themeColor: generated.theme_color,
            backgroundColor: generated.background_color,
            assetVersion,
            manifestJson,
          },
        });

        await tx.applicationBuildJob.create({
          data: {
            id: randomUUID(),
            schoolId: application.schoolId,
            applicationId: schoolAppId,
            buildType: "PWA",
            queueName: "arclivo-mobile-app-builds",
            status: "COMPLETED",
            attemptCount: 1,
            idempotencyKey: `${schoolAppId}:pwa:${assetVersion}`,
            payloadJson: { applicationId: schoolAppId, assetVersion },
            startedAt: new Date(),
            completedAt: new Date(),
          },
        });
        return { manifest: result, manifestJson, sha256: createHash("sha256").update(JSON.stringify(manifestJson)).digest("hex") };
      },
    );
    return successResponse(manifest);
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as Error & { status?: number }).status) : 400;
    return errorResponse("PWA_GENERATION_FAILED", error instanceof Error ? error.message : "Failed to generate PWA.", status);
  }
}
