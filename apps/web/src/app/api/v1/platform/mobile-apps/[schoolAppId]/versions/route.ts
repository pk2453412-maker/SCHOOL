import { z } from "zod";
import { schoolAppConfigSchema } from "@arclivo/app-generator/configuration";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

export async function POST(request: Request, context: { params: Promise<{ schoolAppId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  const { schoolAppId } = await context.params;
  const input = z.object({ version: z.string().max(32).regex(/^\d+\.\d+\.\d+$/) }).strict()
    .safeParse(await request.json().catch(() => null));
  if (!input.success || !z.uuid().safeParse(schoolAppId).success) return errorResponse("INVALID_VERSION", "Provide a valid app ID and version name.", 400);

  return withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId! }, async tx => {
    if (!(await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.manage_releases" })).allowed) {
      return errorResponse("FORBIDDEN", "Version management denied.", 403);
    }
    await tx.$queryRaw`SELECT id FROM school_applications WHERE id = ${schoolAppId}::uuid FOR UPDATE`;
    const app = await tx.schoolApplication.findUnique({
      where: { id: schoolAppId }, include: { branding: true, configuration: true, identifier: true, features: true,
        versions: { orderBy: { versionCode: "desc" }, take: 1 } },
    });
    if (!app?.configuration || !app.identifier || !app.branding) return errorResponse("APP_UNAVAILABLE", "Complete the school app configuration first.", 409);
    const prior = app.versions[0];
    if (prior?.versionName === input.data.version) return successResponse({ id: prior.id, version: prior.versionName, versionCode: prior.versionCode });
    const versionCode = (prior?.versionCode ?? 0) + 1;
    if (versionCode > 2_100_000_000) return errorResponse("VERSION_LIMIT", "Android version code limit reached.", 409);
    const snapshot = schoolAppConfigSchema.safeParse({
      ...(app.configuration.configurationSnapshot as object), schoolId: app.schoolId, applicationId: app.id,
      appName: app.applicationName, shortName: app.shortName, androidPackage: app.identifier.androidPackage,
      version: input.data.version, versionCode, primaryColor: app.branding.primaryColor, secondaryColor: app.branding.secondaryColor,
      backgroundColor: app.branding.backgroundColor, apiBaseUrl: app.configuration.apiBaseUrl, startUrl: app.configuration.approvedStartUrl,
      features: app.features.filter(item => item.enabled).map(item => item.featureKey),
    });
    if (!snapshot.success) return errorResponse("INVALID_CONFIGURATION", "Application configuration could not be snapshotted.", 409);
    const revision = app.configuration.configurationRevision + 1;
    const created = await tx.applicationVersion.create({ data: {
      schoolId: app.schoolId, applicationId: app.id, versionName: input.data.version, versionCode,
      brandingVersion: app.branding.brandingVersion, configurationRevision: revision, snapshot: snapshot.data as Prisma.InputJsonValue,
    } });
    await tx.schoolApplicationConfiguration.update({ where: { applicationId: app.id }, data: {
      androidVersionCode: versionCode, applicationVersion: input.data.version, configurationRevision: revision,
      configurationSnapshot: snapshot.data as Prisma.InputJsonValue,
    } });
    await tx.applicationAuditEvent.create({ data: { applicationId: app.id, schoolId: app.schoolId,
      actorId: actor.userId, action: "APP_VERSION_CREATED", entityType: "ApplicationVersion", entityId: created.id,
      metadata: { version: created.versionName, versionCode },
    } });
    return successResponse({ id: created.id, version: created.versionName, versionCode }, 201);
  });
}
