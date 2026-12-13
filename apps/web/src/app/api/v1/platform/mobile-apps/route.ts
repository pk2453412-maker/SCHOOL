import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { schoolApplicationCreateSchema } from "@arclivo/app-generator";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);

  try {
    const overview = await withPlatformTransaction(
      getPrismaClient(),
      { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      async (tx) => {
        const decision = await authorizePlatformPermissionInTransaction(tx, {
          actor,
          permission: "platform.mobile.view",
        });
        if (!decision.allowed) return null;
        await tx.$queryRaw`SELECT set_config('app.mobile_app_directory_read', 'enabled', true)`;

        const [applications, pendingJobs, activeJobs, androidBuildCount, failedBuildCount] =
          await Promise.all([
            tx.schoolApplication.findMany({
              include: {
                school: { select: { id: true, name: true, schoolCode: true, slug: true, status: true } },
                identifier: true,
                pwaManifest: true,
                androidBuilds: { orderBy: { createdAt: "desc" }, take: 1 },
              },
              orderBy: { updatedAt: "desc" },
            }),
            tx.applicationBuildJob.count({ where: { status: "QUEUED" } }),
            tx.applicationBuildJob.count({
              where: { status: { in: ["VALIDATING", "PREPARING", "BUILDING", "SIGNING", "VERIFYING"] } },
            }),
            tx.androidBuild.count({ where: { status: "COMPLETED" } }),
            tx.androidBuild.count({ where: { status: "FAILED" } }),
          ]);

        const [releaseCounts] = await tx.$queryRaw<Array<{ publishedAndroid: number; publishedPwa: number; approvals: number }>>`
          SELECT count(*) FILTER (WHERE status='PUBLISHED' AND platform='ANDROID')::integer AS "publishedAndroid",
            count(*) FILTER (WHERE status='PUBLISHED' AND platform='IPHONE_PWA')::integer AS "publishedPwa",
            count(*) FILTER (WHERE status='PENDING_APPROVAL')::integer AS approvals
          FROM school_application_releases
        `;
        const analyticsAllowed = (await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.analytics" })).allowed;
        const [activity] = analyticsAllowed ? await tx.$queryRaw<Array<{ requests: number; activations: number; artifactBytes: string }>>`
          SELECT count(*) FILTER (WHERE event_type='ANDROID_DOWNLOAD_REQUESTED')::integer AS requests,
            count(*) FILTER (WHERE event_type='FIRST_AUTHENTICATED_ACTIVATION')::integer AS activations,
            (SELECT COALESCE(sum(file_size_bytes),0)::text FROM android_build_artifacts) AS "artifactBytes"
          FROM application_download_events WHERE occurred_at >= now() - interval '30 days'
        ` : [];
        return {
          applications: applications.map((application) => ({
            id: application.id,
            schoolId: application.schoolId,
            schoolName: application.school.name,
            schoolCode: application.school.schoolCode,
            applicationName: application.applicationName,
            shortName: application.shortName,
            status: application.status,
            updatedAt: application.updatedAt.toISOString(),
            androidPackage: application.identifier?.androidPackage ?? null,
            pwaConfigured: Boolean(application.pwaManifest),
            latestBuildStatus: application.androidBuilds[0]?.status ?? null,
          })),
          metrics: {
            registeredApplications: applications.length,
            configuredAndroidApplications: applications.filter((item) => Boolean(item.identifier)).length,
            successfulAndroidBuilds: androidBuildCount,
            failedAndroidBuilds: failedBuildCount,
            configuredPwaApplications: applications.filter((item) => Boolean(item.pwaManifest)).length,
            pendingBuildJobs: pendingJobs,
            activeBuildJobs: activeJobs,
            publishedAndroid: releaseCounts?.publishedAndroid ?? 0,
            publishedPwa: releaseCounts?.publishedPwa ?? 0,
            approvals: releaseCounts?.approvals ?? 0,
            requests: activity?.requests ?? null,
            activations: activity?.activations ?? null,
            trackedArtifactBytes: activity?.artifactBytes ?? null,
          },
        };
      },
    );
    return overview ? successResponse(overview) : errorResponse("FORBIDDEN", "Mobile apps access denied.", 403);
  } catch {
    return errorResponse("MOBILE_APPS_LIST_FAILED", "Failed to load applications.", 500);
  }
}

export async function POST(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);

  try {
    const input = schoolApplicationCreateSchema.parse(await request.json());

    const application = await withPlatformTransaction(
      getPrismaClient(),
      { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      async (tx) => {
        const decision = await authorizePlatformPermissionInTransaction(tx, {
          actor,
          permission: "platform.mobile.manage",
        });
        if (!decision.allowed) {
          throw Object.assign(new Error("Platform mobile app management denied."), { status: 403 });
        }

        await tx.$queryRaw`SELECT set_config('app.mobile_app_directory_read', 'enabled', true)`;
        const school = await tx.school.findUnique({
          where: { id: input.schoolId },
          select: { id: true, name: true, slug: true, schoolCode: true },
        });
        if (!school) throw Object.assign(new Error("School not found."), { status: 404 });

        const slug = school.slug.replace(/[^a-z0-9]+/gi, "-").toLowerCase().replace(/^-|-$/g, "");
        const androidPackage =
          input.androidPackage ??
          `com.arclivolabs.school.${slug.replace(/[^a-z0-9]/gi, "").toLowerCase()}`;
        if (!/^com\.arclivolabs\.school\.[a-z0-9]+$/.test(androidPackage)) {
          throw Object.assign(new Error("Invalid Android application identifier."), { status: 400 });
        }

        const existingIdentifier = await tx.applicationIdentifier.findUnique({
          where: { androidPackage },
          select: { id: true },
        });
        if (existingIdentifier) {
          throw Object.assign(new Error("Android application identifier is already reserved."), { status: 409 });
        }

        const applicationId = randomUUID();
        const versionId = randomUUID();
        const identifierId = randomUUID();
        const brandingId = randomUUID();
        const configurationId = randomUUID();
        const stablePwaId = `/app/${slug}/`;
        const apiBaseUrl =
          process.env.EXPO_PUBLIC_API_BASE_URL ??
          process.env.NEXT_PUBLIC_API_BASE_URL ??
          "https://api.school.arclivolabs.com";

        await tx.schoolApplication.create({
          data: {
            id: applicationId,
            schoolId: school.id,
            applicationName: input.applicationName,
            shortName: input.shortName,
            description: input.description ?? null,
            slug,
            status: "CONFIGURED",
            createdByUserId: actor.userId,
          },
        });
        await tx.applicationIdentifier.create({
          data: {
            id: identifierId,
            schoolId: school.id,
            applicationId,
            androidPackage,
            pwaStableId: stablePwaId,
          },
        });
        await tx.schoolApplicationBranding.create({
          data: {
            id: brandingId,
            schoolId: school.id,
            applicationId,
            primaryColor: input.primaryColor,
            secondaryColor: input.secondaryColor,
            backgroundColor: input.backgroundColor,
            darkThemeEnabled: input.darkThemeEnabled,
          },
        });
        const snapshot = {
          schoolId: school.id,
          applicationId,
          appName: input.applicationName,
          shortName: input.shortName,
          androidPackage,
          version: input.applicationVersion,
          versionCode: 1,
          primaryColor: input.primaryColor,
          secondaryColor: input.secondaryColor,
          backgroundColor: input.backgroundColor,
          apiBaseUrl,
          startUrl: `/app/${slug}/`,
          features: input.features,
          schoolCode: school.schoolCode,
          schoolName: school.name,
        };
        await tx.schoolApplicationConfiguration.create({
          data: {
            id: configurationId,
            schoolId: school.id,
            applicationId,
            applicationVersion: input.applicationVersion,
            androidVersionCode: 1,
            apiBaseUrl,
            approvedStartUrl: `/app/${slug}/`,
            configurationSnapshot: snapshot,
          },
        });
        await tx.applicationVersion.create({
          data: {
            id: versionId,
            schoolId: school.id,
            applicationId,
            versionName: input.applicationVersion,
            versionCode: 1,
            snapshot,
          },
        });
        await tx.schoolApplicationFeature.createMany({
          data: input.features.map((featureKey) => ({
            id: randomUUID(),
            schoolId: school.id,
            applicationId,
            featureKey,
            enabled: true,
          })),
        });

        return tx.schoolApplication.findUnique({
          where: { id: applicationId },
          include: { school: true, identifier: true, branding: true, configuration: true, features: true },
        });
      },
    );

    return successResponse(application, application ? 201 : 200);
  } catch (error) {
    if (error instanceof Error) {
      const status = "status" in error ? Number((error as Error & { status?: number }).status) : 400;
      return errorResponse(status === 409 ? "CONFLICT" : "INVALID_REQUEST", error.message, status);
    }
    return errorResponse("INVALID_REQUEST", "Invalid school application configuration.", 400);
  }
}
