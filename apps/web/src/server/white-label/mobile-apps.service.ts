import "server-only";
import { createHash, randomUUID } from "node:crypto";
import Redis from "ioredis";
import { Queue } from "bullmq";
import {
  APPLICATION_FEATURE_CATALOG,
  androidBuildTriggerSchema,
  applicationBrandingUpdateSchema,
  applicationConfigurationUpdateSchema,
  applicationFeaturesUpdateSchema,
  buildApplicationPreviews,
  evaluateBrandingContrast,
  generateAndroidPackageId,
  generatePwaManifest,
  isReservedAndroidPackage,
  safeApkFilename,
  schoolApplicationCreateSchema,
  schoolApplicationPatchSchema,
  signingKeyProvisionSchema,
  versionUpdatePolicySchema,
  type ApplicationFeatureKey,
} from "@arclivo/app-generator";
import { openVerifiedApk } from "@arclivo/app-generator/apk-integrity";
import {
  generateAndStoreSchoolBrandAssets,
  readStoredSchoolAssetBytes,
  saveValidatedUploadedAsset,
  type BrandAssetRole,
} from "@arclivo/app-generator/assets";
import { runAndroidBuildPreflight, sanitizeBuildLogMessage } from "@arclivo/app-generator/builds";
import {
  assertSchoolHasWhiteLabelEntitlement,
  computeConfigurationSnapshotHash,
  filterAllowedAppFeaturesByEntitlements,
} from "@arclivo/app-generator/repositories";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { getSchoolFeatureEntitlements } from "@arclivo/database/features";
import { withPlatformTransaction, withTenantTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction, type VerifiedPlatformActor } from "@arclivo/permissions/server";

export type MobileAppPermission =
  | "platform.mobile_apps.view"
  | "platform.mobile_apps.create"
  | "platform.mobile_apps.edit"
  | "platform.mobile_apps.manage_branding"
  | "platform.mobile_apps.manage_features"
  | "platform.mobile_apps.build_android"
  | "platform.mobile_apps.generate_pwa"
  | "platform.mobile_apps.view_build_logs"
  | "platform.mobile_apps.cancel_build"
  | "platform.mobile_apps.retry_build"
  | "platform.mobile_apps.manage_signing"
  | "platform.mobile_apps.download_artifacts"
  | "platform.mobile_apps.manage_releases"
  | "platform.mobile_apps.approve_release"
  | "platform.mobile_apps.publish_release"
  | "platform.mobile_apps.withdraw_release"
  | "platform.mobile_apps.manage_distribution"
  | "platform.mobile_apps.bulk_update"
  | "platform.mobile_apps.analytics.view";

const LEGACY_PERMISSION_FALLBACK: Partial<
  Record<
    MobileAppPermission,
    | "platform.mobile.view"
    | "platform.mobile.manage"
    | "platform.mobile.manage_releases"
    | "platform.mobile.approve"
    | "platform.mobile.publish"
    | "platform.mobile.withdraw"
    | "platform.mobile.bulk_update"
    | "platform.mobile.analytics"
  >
> = {
  "platform.mobile_apps.view": "platform.mobile.view",
  "platform.mobile_apps.create": "platform.mobile.manage",
  "platform.mobile_apps.edit": "platform.mobile.manage",
  "platform.mobile_apps.manage_branding": "platform.mobile.manage",
  "platform.mobile_apps.manage_features": "platform.mobile.manage",
  "platform.mobile_apps.build_android": "platform.mobile.manage",
  "platform.mobile_apps.generate_pwa": "platform.mobile.manage",
  "platform.mobile_apps.view_build_logs": "platform.mobile.view",
  "platform.mobile_apps.cancel_build": "platform.mobile.manage",
  "platform.mobile_apps.retry_build": "platform.mobile.manage",
  "platform.mobile_apps.manage_releases": "platform.mobile.manage_releases",
  "platform.mobile_apps.approve_release": "platform.mobile.approve",
  "platform.mobile_apps.publish_release": "platform.mobile.publish",
  "platform.mobile_apps.withdraw_release": "platform.mobile.withdraw",
  "platform.mobile_apps.manage_distribution": "platform.mobile.publish",
  "platform.mobile_apps.bulk_update": "platform.mobile.bulk_update",
  "platform.mobile_apps.analytics.view": "platform.mobile.analytics",
};

function httpError(message: string, status: number, code = "MOBILE_APP_ERROR"): Error {
  return Object.assign(new Error(message), { status, code });
}

export async function authorizeMobileAppPermission(
  tx: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  permission: MobileAppPermission,
): Promise<{ allowed: boolean; decisionReason: string | null }> {
  const primary = await authorizePlatformPermissionInTransaction(tx, { actor, permission });
  if (primary.allowed) return { allowed: true, decisionReason: null };
  const legacy = LEGACY_PERMISSION_FALLBACK[permission];
  if (legacy) {
    const secondary = await authorizePlatformPermissionInTransaction(tx, { actor, permission: legacy });
    if (secondary.allowed) return { allowed: true, decisionReason: null };
  }
  return { allowed: false, decisionReason: primary.reason ?? `Missing permission ${permission}` };
}

async function assertMobileAppPermission(
  tx: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  permission: MobileAppPermission,
): Promise<void> {
  const decision = await authorizeMobileAppPermission(tx, actor, permission);
  if (!decision.allowed) {
    throw httpError(decision.decisionReason ?? `Permission ${permission} is required.`, 403, "FORBIDDEN");
  }
}

async function enableDirectoryRead(tx: Prisma.TransactionClient): Promise<void> {
  await tx.$queryRaw`SELECT set_config('app.mobile_app_directory_read', 'enabled', true)`;
}

async function recordAudit(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    applicationId?: string | null;
    actorId: string;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  await tx.applicationAuditEvent.create({
    data: {
      id: randomUUID(),
      schoolId: input.schoolId,
      applicationId: input.applicationId ?? null,
      actorId: input.actorId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
    },
  });
}

function getDefaultApiBaseUrl(): string {
  return (
    process.env.EXPO_PUBLIC_API_BASE_URL ??
    process.env.NEXT_PUBLIC_API_BASE_URL ??
    "https://api.school.arclivolabs.com"
  );
}

function maskKeyRef(rawRef: string): string {
  const parts = rawRef.split("/");
  const tail = parts[parts.length - 1] ?? "keystore";
  return `vault://signing-isolated/${tail}`;
}

async function enqueueAndroidBuildJob(payload: {
  schoolId: string;
  applicationId: string;
  buildId: string;
  versionId: string;
  jobId: string;
}): Promise<boolean> {
  if (!process.env.REDIS_URL) return false;
  const connection = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: true });
  const queue = new Queue("arclivo-mobile-app-builds", { connection });
  try {
    await queue.add("mobile-app.build-android", payload, {
      jobId: payload.jobId,
      attempts: 2,
      backoff: { type: "exponential", delay: 30_000 },
    });
    return true;
  } finally {
    await queue.close().catch(() => undefined);
    await connection.quit().catch(() => undefined);
  }
}

async function dispatchQueuedAndroidBuild(actor: VerifiedPlatformActor, payload: {
  schoolId: string;
  applicationId: string;
  buildId: string;
  versionId: string;
  jobId: string;
}): Promise<"ENQUEUED" | "FAILED_DEPENDENCY"> {
  try {
    if (await enqueueAndroidBuildJob(payload)) return "ENQUEUED";
  } catch {
    // Keep the failure detail sanitized; the database build log records the actionable dependency.
  }

  const failureReason = process.env.REDIS_URL
    ? "The Android build queue is unavailable. The build request was saved, but APK compilation did not start. Verify Redis connectivity and retry."
    : "REDIS_URL is not configured. The build request was saved, but APK compilation did not start. Configure the Redis build queue and retry.";
  await withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await enableDirectoryRead(tx);
      await tx.androidBuild.updateMany({
        where: { id: payload.buildId, schoolId: payload.schoolId, status: "QUEUED" },
        data: { status: "FAILED", failureReason, buildCompletedAt: new Date() },
      });
      await tx.applicationBuildJob.updateMany({
        where: { id: payload.jobId, schoolId: payload.schoolId, status: "QUEUED" },
        data: { status: "FAILED", completedAt: new Date() },
      });
      await tx.schoolApplication.updateMany({
        where: { id: payload.applicationId, schoolId: payload.schoolId, status: "BUILDING" },
        data: { status: "READY" },
      });
      await tx.applicationBuildLog.create({
        data: {
          id: randomUUID(),
          schoolId: payload.schoolId,
          applicationId: payload.applicationId,
          buildId: payload.buildId,
          stage: "QUEUE_UNAVAILABLE",
          level: "WARN",
          message: failureReason,
        },
      });
    },
  );
  return "FAILED_DEPENDENCY";
}

async function checkSchoolEntitlements(
  tx: Prisma.TransactionClient,
  schoolId: string,
  requestedFeatures: readonly ApplicationFeatureKey[],
) {
  await tx.$queryRaw`SELECT set_config('app.current_school_id', ${schoolId}, true)`;
  const entitlements = await getSchoolFeatureEntitlements(tx, { schoolId }).catch(() => []);
  assertSchoolHasWhiteLabelEntitlement(entitlements);
  const evaluation = filterAllowedAppFeaturesByEntitlements(requestedFeatures, entitlements);
  if (evaluation.blocked.length > 0) {
    const blockedList = evaluation.blocked.map((b) => `${b.featureKey} (${b.entitlementKey})`).join(", ");
    throw httpError(
      `Requested features exceed school subscription entitlements: ${blockedList}.`,
      403,
      "ENTITLEMENT_DENIED",
    );
  }
  return entitlements;
}

async function syncGeneratedAssetsAndPreviews(
  tx: Prisma.TransactionClient,
  input: {
    schoolId: string;
    schoolName: string;
    schoolCode: string;
    applicationId: string;
    applicationName: string;
    shortName: string;
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    darkThemeEnabled: boolean;
    brandingVersion: number;
    androidPackage: string;
    version: string;
    versionCode: number;
    enabledFeatures: string[];
  },
): Promise<{ generatedAssetCount: number }> {
  let generatedAssetCount = 0;
  try {
    const files = await generateAndStoreSchoolBrandAssets({
      schoolId: input.schoolId,
      applicationId: input.applicationId,
      primaryColor: input.primaryColor,
      secondaryColor: input.secondaryColor,
      backgroundColor: input.backgroundColor,
      brandingVersion: input.brandingVersion,
    });
    generatedAssetCount = files.length;
    for (const file of files) {
      await tx.pWAGeneratedAsset.upsert({
        where: {
          applicationId_assetKind_relativePath: {
            applicationId: input.applicationId,
            assetKind: file.assetKind,
            relativePath: file.relativePath,
          },
        },
        create: {
          id: randomUUID(),
          schoolId: input.schoolId,
          applicationId: input.applicationId,
          assetKind: file.assetKind,
          relativePath: file.relativePath,
          mimeType: file.mimeType,
          sizeBytes: BigInt(file.sizeBytes),
          sha256: file.sha256,
        },
        update: {
          mimeType: file.mimeType,
          sizeBytes: BigInt(file.sizeBytes),
          sha256: file.sha256,
        },
      });
    }

    const byKind = new Map(files.map((f) => [f.assetKind, f.relativePath]));
    await tx.schoolApplicationBranding.update({
      where: { applicationId: input.applicationId },
      data: {
        logoAssetKey: byKind.get("logo") ?? undefined,
        androidIconAssetKey: byKind.get("android-icon") ?? undefined,
        adaptiveIconAssetKey: byKind.get("adaptive-icon") ?? undefined,
        notificationIconAssetKey: byKind.get("notification-icon") ?? undefined,
        iphoneIconAssetKey: byKind.get("iphone-icon") ?? undefined,
        splashAssetKey: byKind.get("splash") ?? undefined,
      },
    });
  } catch {
    // Non-fatal in read-only test workspaces; database state stays consistent.
  }

  const previews = buildApplicationPreviews({
    schoolName: input.schoolName,
    schoolCode: input.schoolCode,
    applicationName: input.applicationName,
    shortName: input.shortName,
    primaryColor: input.primaryColor,
    secondaryColor: input.secondaryColor,
    backgroundColor: input.backgroundColor,
    darkThemeEnabled: input.darkThemeEnabled,
    androidPackage: input.androidPackage,
    version: input.version,
    versionCode: input.versionCode,
    enabledFeatures: input.enabledFeatures,
  });

  for (const preview of previews) {
    await tx.applicationPreview.upsert({
      where: {
        applicationId_platform_theme_routeKey: {
          applicationId: input.applicationId,
          platform: preview.platform,
          theme: preview.theme,
          routeKey: preview.routeKey,
        },
      },
      create: {
        id: randomUUID(),
        schoolId: input.schoolId,
        applicationId: input.applicationId,
        platform: preview.platform,
        theme: preview.theme,
        routeKey: preview.routeKey,
        previewJson: preview as unknown as Prisma.InputJsonValue,
      },
      update: {
        previewJson: preview as unknown as Prisma.InputJsonValue,
      },
    });
  }

  return { generatedAssetCount };
}

export async function listMobileAppSchools(actor: VerifiedPlatformActor) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.view");
      await enableDirectoryRead(tx);
      const schools = await tx.school.findMany({
        where: { status: { in: ["TRIAL", "ACTIVE"] } },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          schoolCode: true,
          slug: true,
          status: true,
          domains: {
            where: { isActive: true },
            select: { normalizedHostname: true, verificationStatus: true, lifecycleStatus: true },
            take: 3,
          },
          subscriptions: {
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { status: true, planVersion: { select: { version: true, configuration: true, plan: { select: { code: true } } } } },
          },
          schoolApplications: { select: { id: true, status: true }, take: 1 },
        },
      });
      return schools.map((s) => {
        const planConfig = (s.subscriptions[0]?.planVersion?.configuration ?? null) as { name?: string } | null;
        return {
          id: s.id,
          name: s.name,
          schoolCode: s.schoolCode,
          slug: s.slug,
          status: s.status,
          primaryDomain: s.domains[0]?.normalizedHostname ?? null,
          subscriptionStatus: s.subscriptions[0]?.status ?? "NONE",
          planName: planConfig?.name ?? s.subscriptions[0]?.planVersion?.plan?.code ?? null,
          existingApplicationId: s.schoolApplications[0]?.id ?? null,
        };
      });
    },
  );
}

export async function listMobileAppsOverview(actor: VerifiedPlatformActor, schoolId?: string) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.view");
      await enableDirectoryRead(tx);

      const [applications, pendingJobs, activeJobs, androidBuildCount, failedBuildCount] =
        await Promise.all([
          tx.schoolApplication.findMany({
            where: schoolId ? { schoolId } : undefined,
            include: {
              school: { select: { id: true, name: true, schoolCode: true, slug: true, status: true } },
              identifier: true,
              branding: {
                select: { primaryColor: true, secondaryColor: true, backgroundColor: true, darkThemeEnabled: true },
              },
              configuration: { select: { applicationVersion: true, androidVersionCode: true } },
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
      const analyticsAllowed = (
        await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.mobile.analytics" })
      ).allowed;
      const [activity] = analyticsAllowed
        ? await tx.$queryRaw<Array<{ requests: number; activations: number; artifactBytes: string }>>`
            SELECT count(*) FILTER (WHERE event_type='ANDROID_DOWNLOAD_REQUESTED')::integer AS requests,
              count(*) FILTER (WHERE event_type='FIRST_AUTHENTICATED_ACTIVATION')::integer AS activations,
              (SELECT COALESCE(sum(file_size_bytes),0)::text FROM android_build_artifacts) AS "artifactBytes"
            FROM application_download_events WHERE occurred_at >= now() - interval '30 days'
          `
        : [];
      const [artifactSumRow] = await tx.$queryRaw<Array<{ artifactBytes: string }>>`
        SELECT COALESCE(sum(file_size_bytes), 0)::text AS "artifactBytes" FROM android_build_artifacts
      `;

      const latestVersions = applications
        .map((app) => app.configuration?.applicationVersion)
        .filter((v): v is string => Boolean(v));

      return {
        applications: applications.map((application) => ({
          id: application.id,
          schoolId: application.schoolId,
          schoolName: application.school.name,
          schoolCode: application.school.schoolCode,
          schoolSlug: application.school.slug,
          applicationName: application.applicationName,
          shortName: application.shortName,
          status: application.status,
          updatedAt: application.updatedAt.toISOString(),
          androidPackage: application.identifier?.androidPackage ?? null,
          pwaConfigured: Boolean(application.pwaManifest),
          latestBuildStatus: application.androidBuilds[0]?.status ?? null,
          versionName: application.configuration?.applicationVersion ?? "1.0.0",
          versionCode: application.configuration?.androidVersionCode ?? 1,
          primaryColor: application.branding?.primaryColor ?? "#4F46E5",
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
          trackedArtifactBytes: activity?.artifactBytes ?? artifactSumRow?.artifactBytes ?? "0",
          latestApplicationVersion: latestVersions[0] ?? null,
        },
      };
    },
  );
}

export async function createSchoolMobileApp(actor: VerifiedPlatformActor, rawInput: unknown) {
  const input = schoolApplicationCreateSchema.parse(rawInput);
  const contrast = evaluateBrandingContrast({
    primaryColor: input.primaryColor,
    secondaryColor: input.secondaryColor,
    backgroundColor: input.backgroundColor,
    darkThemeEnabled: input.darkThemeEnabled,
  });
  if (!contrast.passed) {
    throw httpError(contrast.errors.join(" "), 400, "CONTRAST_ERROR");
  }

  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.create");
      await enableDirectoryRead(tx);

      const school = await tx.school.findUnique({
        where: { id: input.schoolId },
        select: { id: true, name: true, slug: true, schoolCode: true },
      });
      if (!school) throw httpError("School not found.", 404, "SCHOOL_NOT_FOUND");

      const existingSchoolApp = await tx.schoolApplication.findUnique({
        where: { schoolId: school.id },
        select: { id: true },
      });
      if (existingSchoolApp) {
        throw httpError("This school already has a registered white-label application.", 409, "CONFLICT");
      }

      await checkSchoolEntitlements(tx, school.id, input.features);

      const slug = school.slug.replace(/[^a-z0-9]+/gi, "-").toLowerCase().replace(/^-|-$/g, "");
      const androidPackage = input.androidPackage ?? generateAndroidPackageId(slug);
      if (!isReservedAndroidPackage(androidPackage)) {
        throw httpError("Invalid Android application identifier.", 400, "INVALID_PACKAGE_ID");
      }

      const existingIdentifier = await tx.applicationIdentifier.findUnique({
        where: { androidPackage },
        select: { id: true },
      });
      if (existingIdentifier) {
        throw httpError("Android application identifier is already reserved.", 409, "CONFLICT");
      }

      const applicationId = randomUUID();
      const versionId = randomUUID();
      const stablePwaId = `/app/${slug}/`;
      const apiBaseUrl = getDefaultApiBaseUrl();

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
          id: randomUUID(),
          schoolId: school.id,
          applicationId,
          androidPackage,
          pwaStableId: stablePwaId,
        },
      });
      await tx.schoolApplicationBranding.create({
        data: {
          id: randomUUID(),
          schoolId: school.id,
          applicationId,
          primaryColor: input.primaryColor,
          secondaryColor: input.secondaryColor,
          backgroundColor: input.backgroundColor,
          darkThemeEnabled: input.darkThemeEnabled,
          supportEmail: input.supportEmail ?? null,
          supportPhone: input.supportPhone ?? null,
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
        startUrl: stablePwaId,
        features: input.features,
        schoolCode: school.schoolCode,
        schoolName: school.name,
      };
      await tx.schoolApplicationConfiguration.create({
        data: {
          id: randomUUID(),
          schoolId: school.id,
          applicationId,
          applicationVersion: input.applicationVersion,
          androidVersionCode: 1,
          apiBaseUrl,
          approvedStartUrl: stablePwaId,
          configurationSnapshot: snapshot as Prisma.InputJsonValue,
        },
      });
      await tx.applicationVersion.create({
        data: {
          id: versionId,
          schoolId: school.id,
          applicationId,
          versionName: input.applicationVersion,
          versionCode: 1,
          snapshot: snapshot as Prisma.InputJsonValue,
        },
      });
      await tx.schoolApplicationFeature.createMany({
        data: APPLICATION_FEATURE_CATALOG.map((item) => ({
          id: randomUUID(),
          schoolId: school.id,
          applicationId,
          featureKey: item.key,
          enabled: input.features.includes(item.key),
        })),
      });

      await syncGeneratedAssetsAndPreviews(tx, {
        schoolId: school.id,
        schoolName: school.name,
        schoolCode: school.schoolCode,
        applicationId,
        applicationName: input.applicationName,
        shortName: input.shortName,
        primaryColor: input.primaryColor,
        secondaryColor: input.secondaryColor,
        backgroundColor: input.backgroundColor,
        darkThemeEnabled: input.darkThemeEnabled,
        brandingVersion: 1,
        androidPackage,
        version: input.applicationVersion,
        versionCode: 1,
        enabledFeatures: input.features,
      });

      await recordAudit(tx, {
        schoolId: school.id,
        applicationId,
        actorId: actor.userId,
        action: "SCHOOL_APPLICATION_CREATED",
        entityType: "SchoolApplication",
        entityId: applicationId,
        metadata: { androidPackage, stablePwaId, contrastWarnings: contrast.warnings },
      });

      return tx.schoolApplication.findUnique({
        where: { id: applicationId },
        include: {
          school: true,
          identifier: true,
          branding: true,
          configuration: true,
          features: true,
        },
      });
    },
  );
}

export async function getSchoolMobileAppDetail(actor: VerifiedPlatformActor, schoolAppId: string) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.view");
      await enableDirectoryRead(tx);
      const canViewLogs = (
        await authorizeMobileAppPermission(tx, actor, "platform.mobile_apps.view_build_logs")
      ).allowed;

      const app = await tx.schoolApplication.findUnique({
        where: { id: schoolAppId },
        include: {
          school: {
            select: {
              id: true,
              name: true,
              schoolCode: true,
              slug: true,
              status: true,
              domains: {
                where: { isActive: true },
                select: {
                  id: true,
                  normalizedHostname: true,
                  isPrimary: true,
                  lifecycleStatus: true,
                  routingStatus: true,
                  verificationStatus: true,
                  certificateStatus: true,
                },
              },
            },
          },
          branding: true,
          configuration: true,
          features: { orderBy: { featureKey: "asc" } },
          identifier: true,
          versions: { orderBy: { versionCode: "desc" }, take: 25 },
          pwaManifest: true,
          pwaAssets: { orderBy: { createdAt: "desc" } },
          androidBuilds: {
            orderBy: { createdAt: "desc" },
            take: 50,
            include: { artifacts: true },
          },
          signingKeys: {
            select: {
              id: true,
              provider: true,
              certificateFingerprint: true,
              ownershipDocumented: true,
              createdAt: true,
              rotatedAt: true,
            },
          },
          previews: { orderBy: [{ platform: "asc" }, { theme: "asc" }, { routeKey: "asc" }] },
          auditEvents: { orderBy: { createdAt: "desc" }, take: 30 },
          ...(canViewLogs
            ? { buildLogs: { orderBy: { createdAt: "desc" }, take: 100 } }
            : {}),
        },
      });
      if (!app) throw httpError("School application not found.", 404, "NOT_FOUND");
      const contrast = app.branding
        ? evaluateBrandingContrast({
            primaryColor: app.branding.primaryColor,
            secondaryColor: app.branding.secondaryColor,
            backgroundColor: app.branding.backgroundColor,
            darkThemeEnabled: app.branding.darkThemeEnabled,
          })
        : null;

      return {
        ...app,
        pwaAssets: app.pwaAssets.map((a) => ({ ...a, sizeBytes: a.sizeBytes.toString() })),
        androidBuilds: app.androidBuilds.map((b) => ({
          ...b,
          artifacts: b.artifacts.map((art) => ({ ...art, fileSizeBytes: art.fileSizeBytes.toString() })),
        })),
        contrast,
        featureCatalog: APPLICATION_FEATURE_CATALOG,
      };
    },
  );
}

export async function updateSchoolMobileApp(
  actor: VerifiedPlatformActor,
  schoolAppId: string,
  rawInput: unknown,
) {
  const input = schoolApplicationPatchSchema.parse(rawInput);
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.edit");
      await enableDirectoryRead(tx);
      const application = await tx.schoolApplication.findUnique({
        where: { id: schoolAppId },
        include: { school: true, branding: true, configuration: true, identifier: true, features: true },
      });
      if (!application) throw httpError("School application not found.", 404, "NOT_FOUND");

      if (input.primaryColor || input.secondaryColor || input.backgroundColor) {
        const nextContrast = evaluateBrandingContrast({
          primaryColor: input.primaryColor ?? application.branding?.primaryColor ?? "#4F46E5",
          secondaryColor: input.secondaryColor ?? application.branding?.secondaryColor ?? "#818CF8",
          backgroundColor: input.backgroundColor ?? application.branding?.backgroundColor ?? "#FFFFFF",
          darkThemeEnabled: input.darkThemeEnabled ?? application.branding?.darkThemeEnabled ?? true,
        });
        if (!nextContrast.passed) throw httpError(nextContrast.errors.join(" "), 400, "CONTRAST_ERROR");
      }

      const nextName = input.applicationName ?? application.applicationName;
      const nextShort = input.shortName ?? application.shortName;
      await tx.schoolApplication.update({
        where: { id: schoolAppId },
        data: {
          applicationName: nextName,
          shortName: nextShort,
          description: input.description === undefined ? application.description : input.description,
        },
      });
      const updatedBranding = await tx.schoolApplicationBranding.update({
        where: { applicationId: schoolAppId },
        data: {
          primaryColor: input.primaryColor ?? application.branding?.primaryColor,
          secondaryColor: input.secondaryColor ?? application.branding?.secondaryColor,
          backgroundColor: input.backgroundColor ?? application.branding?.backgroundColor,
          darkThemeEnabled: input.darkThemeEnabled ?? application.branding?.darkThemeEnabled,
          supportEmail: input.supportEmail === undefined ? application.branding?.supportEmail : input.supportEmail,
          supportPhone: input.supportPhone === undefined ? application.branding?.supportPhone : input.supportPhone,
          brandingVersion: { increment: 1 },
        },
      });

      if (application.configuration) {
        const nextSnapshot = {
          ...(application.configuration.configurationSnapshot as Record<string, unknown>),
          appName: nextName,
          shortName: nextShort,
          primaryColor: updatedBranding.primaryColor,
          secondaryColor: updatedBranding.secondaryColor,
          backgroundColor: updatedBranding.backgroundColor,
        };
        await tx.schoolApplicationConfiguration.update({
          where: { applicationId: schoolAppId },
          data: {
            configurationRevision: { increment: 1 },
            configurationSnapshot: nextSnapshot as Prisma.InputJsonValue,
          },
        });
      }

      await recordAudit(tx, {
        schoolId: application.schoolId,
        applicationId: schoolAppId,
        actorId: actor.userId,
        action: "SCHOOL_APPLICATION_UPDATED",
        entityType: "SchoolApplication",
        entityId: schoolAppId,
        metadata: { changedFields: Object.keys(input) },
      });

      return tx.schoolApplication.findUnique({
        where: { id: schoolAppId },
        include: { school: true, identifier: true, branding: true, configuration: true, features: true },
      });
    },
  );
}

export async function updateSchoolAppBranding(
  actor: VerifiedPlatformActor,
  schoolAppId: string,
  rawInput: unknown,
) {
  const input = applicationBrandingUpdateSchema.parse(rawInput);
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.manage_branding");
      await enableDirectoryRead(tx);

      const application = await tx.schoolApplication.findUnique({
        where: { id: schoolAppId },
        include: { school: true, branding: true, configuration: true, identifier: true, features: true },
      });
      if (!application || !application.branding) {
        throw httpError("School application branding record not found.", 404, "NOT_FOUND");
      }

      const nextPrimary = input.primaryColor ?? application.branding.primaryColor;
      const nextSecondary = input.secondaryColor ?? application.branding.secondaryColor;
      const nextBackground = input.backgroundColor ?? application.branding.backgroundColor;
      const nextDark = input.darkThemeEnabled ?? application.branding.darkThemeEnabled;

      const contrast = evaluateBrandingContrast({
        primaryColor: nextPrimary,
        secondaryColor: nextSecondary,
        backgroundColor: nextBackground,
        darkThemeEnabled: nextDark,
      });
      if (!contrast.passed) {
        throw httpError(contrast.errors.join(" "), 400, "CONTRAST_ERROR");
      }

      const updatedBranding = await tx.schoolApplicationBranding.update({
        where: { applicationId: schoolAppId },
        data: {
          primaryColor: nextPrimary,
          secondaryColor: nextSecondary,
          backgroundColor: nextBackground,
          darkThemeEnabled: nextDark,
          supportEmail: input.supportEmail === undefined ? application.branding.supportEmail : input.supportEmail,
          supportPhone: input.supportPhone === undefined ? application.branding.supportPhone : input.supportPhone,
          ...(input.logoAssetKey !== undefined ? { logoAssetKey: input.logoAssetKey } : {}),
          ...(input.androidIconAssetKey !== undefined ? { androidIconAssetKey: input.androidIconAssetKey } : {}),
          ...(input.adaptiveIconAssetKey !== undefined ? { adaptiveIconAssetKey: input.adaptiveIconAssetKey } : {}),
          ...(input.notificationIconAssetKey !== undefined ? { notificationIconAssetKey: input.notificationIconAssetKey } : {}),
          ...(input.iphoneIconAssetKey !== undefined ? { iphoneIconAssetKey: input.iphoneIconAssetKey } : {}),
          ...(input.splashAssetKey !== undefined ? { splashAssetKey: input.splashAssetKey } : {}),
          ...(input.loginBackgroundAssetKey !== undefined ? { loginBackgroundAssetKey: input.loginBackgroundAssetKey } : {}),
          brandingVersion: { increment: 1 },
        },
      });

      if (input.generateDefaultAssets) {
        await syncGeneratedAssetsAndPreviews(tx, {
          schoolId: application.schoolId,
          schoolName: application.school.name,
          schoolCode: application.school.schoolCode,
          applicationId: application.id,
          applicationName: application.applicationName,
          shortName: application.shortName,
          primaryColor: updatedBranding.primaryColor,
          secondaryColor: updatedBranding.secondaryColor,
          backgroundColor: updatedBranding.backgroundColor,
          darkThemeEnabled: updatedBranding.darkThemeEnabled,
          brandingVersion: updatedBranding.brandingVersion,
          androidPackage: application.identifier?.androidPackage ?? generateAndroidPackageId(application.school.slug),
          version: application.configuration?.applicationVersion ?? "1.0.0",
          versionCode: application.configuration?.androidVersionCode ?? 1,
          enabledFeatures: application.features.filter((f) => f.enabled).map((f) => f.featureKey),
        });
      }

      await recordAudit(tx, {
        schoolId: application.schoolId,
        applicationId: application.id,
        actorId: actor.userId,
        action: "SCHOOL_APPLICATION_BRANDING_UPDATED",
        entityType: "SchoolApplicationBranding",
        entityId: updatedBranding.id,
        metadata: { brandingVersion: updatedBranding.brandingVersion, contrast },
      });

      return { branding: updatedBranding, contrast };
    },
  );
}

export async function uploadSchoolAppBrandAsset(
  actor: VerifiedPlatformActor,
  schoolAppId: string,
  input: { assetRole: BrandAssetRole; bytes: Buffer; mimeType: string },
) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.manage_branding");
      await enableDirectoryRead(tx);

      const app = await tx.schoolApplication.findUnique({
        where: { id: schoolAppId },
        select: { id: true, schoolId: true },
      });
      if (!app) throw httpError("School application not found.", 404, "NOT_FOUND");

      const stored = await saveValidatedUploadedAsset({
        schoolId: app.schoolId,
        applicationId: app.id,
        assetRole: input.assetRole,
        bytes: input.bytes,
        declaredMimeType: input.mimeType,
      });

      const roleToColumn: Partial<Record<BrandAssetRole, keyof Prisma.SchoolApplicationBrandingUpdateInput>> = {
        logo: "logoAssetKey",
        "android-icon": "androidIconAssetKey",
        "adaptive-icon": "adaptiveIconAssetKey",
        "notification-icon": "notificationIconAssetKey",
        "iphone-icon": "iphoneIconAssetKey",
        splash: "splashAssetKey",
        "login-background": "loginBackgroundAssetKey",
      };
      const column = roleToColumn[input.assetRole];

      await tx.pWAGeneratedAsset.create({
        data: {
          id: randomUUID(),
          schoolId: app.schoolId,
          applicationId: app.id,
          assetKind: input.assetRole,
          relativePath: stored.relativePath,
          mimeType: stored.mimeType,
          sizeBytes: BigInt(stored.sizeBytes),
          sha256: stored.sha256,
        },
      });

      if (column) {
        await tx.schoolApplicationBranding.update({
          where: { applicationId: app.id },
          data: {
            [column]: stored.relativePath,
            brandingVersion: { increment: 1 },
          },
        });
      }

      await recordAudit(tx, {
        schoolId: app.schoolId,
        applicationId: app.id,
        actorId: actor.userId,
        action: "SCHOOL_APPLICATION_ASSET_UPLOADED",
        entityType: "PWAGeneratedAsset",
        entityId: stored.relativePath,
        metadata: { assetRole: input.assetRole, sizeBytes: stored.sizeBytes, width: stored.width, height: stored.height },
      });

      return stored;
    },
  );
}

export async function updateSchoolAppFeatures(
  actor: VerifiedPlatformActor,
  schoolAppId: string,
  rawInput: unknown,
) {
  const input = applicationFeaturesUpdateSchema.parse(rawInput);
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.manage_features");
      await enableDirectoryRead(tx);

      const app = await tx.schoolApplication.findUnique({
        where: { id: schoolAppId },
        include: { school: true, branding: true, configuration: true, identifier: true },
      });
      if (!app) throw httpError("School application not found.", 404, "NOT_FOUND");

      const enabledKeys = input.features.filter((f) => f.enabled).map((f) => f.featureKey);
      await checkSchoolEntitlements(tx, app.schoolId, enabledKeys);

      for (const item of input.features) {
        await tx.schoolApplicationFeature.upsert({
          where: {
            applicationId_featureKey: {
              applicationId: schoolAppId,
              featureKey: item.featureKey,
            },
          },
          create: {
            id: randomUUID(),
            schoolId: app.schoolId,
            applicationId: schoolAppId,
            featureKey: item.featureKey,
            enabled: item.enabled,
          },
          update: { enabled: item.enabled },
        });
      }

      const updatedFeatures = await tx.schoolApplicationFeature.findMany({
        where: { applicationId: schoolAppId },
        orderBy: { featureKey: "asc" },
      });
      const activeKeys = updatedFeatures.filter((f) => f.enabled).map((f) => f.featureKey);

      if (app.configuration) {
        const nextSnapshot = {
          ...(app.configuration.configurationSnapshot as Record<string, unknown>),
          features: activeKeys,
        };
        await tx.schoolApplicationConfiguration.update({
          where: { applicationId: schoolAppId },
          data: {
            configurationRevision: { increment: 1 },
            configurationSnapshot: nextSnapshot as Prisma.InputJsonValue,
          },
        });
      }

      await recordAudit(tx, {
        schoolId: app.schoolId,
        applicationId: schoolAppId,
        actorId: actor.userId,
        action: "SCHOOL_APPLICATION_FEATURES_UPDATED",
        entityType: "SchoolApplicationFeature",
        entityId: schoolAppId,
        metadata: { enabledFeatures: activeKeys },
      });

      return updatedFeatures;
    },
  );
}

export async function updateSchoolAppConfiguration(
  actor: VerifiedPlatformActor,
  schoolAppId: string,
  rawInput: unknown,
) {
  const input = applicationConfigurationUpdateSchema.parse(rawInput);
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.edit");
      await enableDirectoryRead(tx);

      const app = await tx.schoolApplication.findUnique({
        where: { id: schoolAppId },
        include: { school: true, identifier: true, branding: true, configuration: true, features: true },
      });
      if (!app || !app.configuration) {
        throw httpError("School application configuration not found.", 404, "NOT_FOUND");
      }

      const nextVersionName = input.applicationVersion ?? app.configuration.applicationVersion;
      const nextVersionCode = input.incrementVersionCode
        ? app.configuration.androidVersionCode + 1
        : app.configuration.androidVersionCode;
      const nextApiBaseUrl = input.apiBaseUrl ?? app.configuration.apiBaseUrl;
      const nextRevision = app.configuration.configurationRevision + 1;
      const enabledKeys = app.features.filter((f) => f.enabled).map((f) => f.featureKey);

      const nextSnapshot = {
        ...(app.configuration.configurationSnapshot as Record<string, unknown>),
        version: nextVersionName,
        versionCode: nextVersionCode,
        apiBaseUrl: nextApiBaseUrl,
        features: enabledKeys,
      };

      const updatedConfig = await tx.schoolApplicationConfiguration.update({
        where: { applicationId: schoolAppId },
        data: {
          applicationVersion: nextVersionName,
          androidVersionCode: nextVersionCode,
          apiBaseUrl: nextApiBaseUrl,
          configurationRevision: nextRevision,
          configurationSnapshot: nextSnapshot as Prisma.InputJsonValue,
        },
      });

      if (input.masterSourceVersion) {
        await tx.schoolApplication.update({
          where: { id: schoolAppId },
          data: { masterSourceVersion: input.masterSourceVersion },
        });
      }

      if (input.incrementVersionCode) {
        await tx.applicationVersion.create({
          data: {
            id: randomUUID(),
            schoolId: app.schoolId,
            applicationId: schoolAppId,
            versionName: nextVersionName,
            versionCode: nextVersionCode,
            brandingVersion: app.branding?.brandingVersion ?? 1,
            configurationRevision: nextRevision,
            snapshot: nextSnapshot as Prisma.InputJsonValue,
          },
        });
      }

      await recordAudit(tx, {
        schoolId: app.schoolId,
        applicationId: schoolAppId,
        actorId: actor.userId,
        action: "SCHOOL_APPLICATION_CONFIGURATION_UPDATED",
        entityType: "SchoolApplicationConfiguration",
        entityId: updatedConfig.id,
        metadata: { applicationVersion: nextVersionName, androidVersionCode: nextVersionCode },
      });

      return updatedConfig;
    },
  );
}

export async function validateSchoolMobileApp(actor: VerifiedPlatformActor, schoolAppId: string) {
  const preflight = await runAndroidBuildPreflight();
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.edit");
      await enableDirectoryRead(tx);

      const app = await tx.schoolApplication.findUnique({
        where: { id: schoolAppId },
        include: {
          school: {
            select: {
              id: true,
              name: true,
              status: true,
              domains: { where: { isActive: true, verificationStatus: "VERIFIED" }, select: { id: true, normalizedHostname: true } },
            },
          },
          identifier: true,
          branding: true,
          configuration: true,
          features: true,
          signingKeys: true,
          pwaManifest: true,
        },
      });
      if (!app) throw httpError("School application not found.", 404, "NOT_FOUND");

      const contrast = app.branding
        ? evaluateBrandingContrast({
            primaryColor: app.branding.primaryColor,
            secondaryColor: app.branding.secondaryColor,
            backgroundColor: app.branding.backgroundColor,
            darkThemeEnabled: app.branding.darkThemeEnabled,
          })
        : null;

      let entitlementOk = true;
      let entitlementReason = "All selected application features fit the school subscription.";
      try {
        const enabled = app.features.filter((f) => f.enabled).map((f) => f.featureKey as ApplicationFeatureKey);
        await checkSchoolEntitlements(tx, app.schoolId, enabled);
      } catch (err) {
        entitlementOk = false;
        entitlementReason = err instanceof Error ? err.message : "Subscription entitlement check failed.";
      }

      const signingVariables = [
        ["MOBILE_SIGNING_ROOT", process.env.MOBILE_SIGNING_ROOT],
        ["MOBILE_BRANDING_ROOT", process.env.MOBILE_BRANDING_ROOT],
        ["ANDROID_KEYSTORE_PASSWORD", process.env.ANDROID_KEYSTORE_PASSWORD],
        ["ANDROID_KEY_ALIAS", process.env.ANDROID_KEY_ALIAS],
        ["ANDROID_KEY_PASSWORD", process.env.ANDROID_KEY_PASSWORD],
      ] as const;
      const missingSigningConfiguration = signingVariables.filter(([, value]) => !value).map(([name]) => name);
      const signingProviderReady = preflight.signingReady && missingSigningConfiguration.length === 0;

      const checks = [
        {
          key: "school_active",
          label: "Active school status",
          passed: app.school.status === "ACTIVE" || app.school.status === "TRIAL",
          detail: `School status is ${app.school.status}.`,
        },
        {
          key: "android_identifier",
          label: "Reserved Android application identifier",
          passed: Boolean(app.identifier && isReservedAndroidPackage(app.identifier.androidPackage)),
          detail: app.identifier?.androidPackage ?? "Identifier missing.",
        },
        {
          key: "branding_contrast",
          label: "WCAG color contrast & theme safety",
          passed: Boolean(contrast?.passed),
          detail: contrast?.errors[0] ?? contrast?.warnings[0] ?? "Color contrast checks passed.",
        },
        {
          key: "subscription_entitlements",
          label: "Subscription feature entitlements",
          passed: entitlementOk,
          detail: entitlementReason,
        },
        {
          key: "signing_provider",
          label: "Configured Android signing provider",
          passed: signingProviderReady,
          detail: signingProviderReady
            ? "Signing environment is configured. The worker still verifies the real keystore certificate before recording an identity."
            : `Signing configuration is incomplete: ${[...missingSigningConfiguration, ...(!preflight.signingReady ? ["keytool/apksigner"] : [])].join(", ") || "provider unavailable"}.`,
        },
        {
          key: "android_build_host",
          label: "Android SDK / JDK build infrastructure",
          passed: preflight.androidBuildReady,
          detail: preflight.androidBuildReady
            ? "Android SDK and JDK available."
            : preflight.missingPrerequisites.join(" "),
        },
        {
          key: "pwa_manifest_generated",
          label: "iPhone PWA manifest generated",
          passed: Boolean(app.pwaManifest),
          detail: app.pwaManifest ? `Scope ${app.pwaManifest.scope} v${app.pwaManifest.assetVersion}` : "Run Generate PWA first.",
        },
        {
          key: "signing_identity",
          label: "Verified signing certificate identity",
          passed: app.signingKeys.length > 0 && app.signingKeys.every((key) => key.ownershipDocumented),
          detail: app.signingKeys.length > 0
            ? `Verified certificate ${app.signingKeys[0]!.certificateFingerprint}; ownership ${app.signingKeys[0]!.ownershipDocumented ? "confirmed" : "awaiting authorized confirmation"}.`
            : "No artifact has established a verified certificate identity yet; the first successful signed build records it.",
        },
      ];

      await recordAudit(tx, {
        schoolId: app.schoolId,
        applicationId: app.id,
        actorId: actor.userId,
        action: "SCHOOL_APPLICATION_VALIDATED",
        entityType: "SchoolApplication",
        entityId: app.id,
        metadata: { checksPassed: checks.filter((c) => c.passed).length, checksTotal: checks.length },
      });

      return {
        configReady: checks.slice(0, 4).every((c) => c.passed),
        androidReady: checks.filter((check) => ["school_active", "android_identifier", "branding_contrast", "subscription_entitlements", "signing_provider", "android_build_host"].includes(check.key)).every((check) => check.passed),
        pwaReady: checks.filter((c) => ["school_active", "branding_contrast", "subscription_entitlements", "pwa_manifest_generated"].includes(c.key)).every((c) => c.passed),
        checks,
        contrast,
        preflight,
      };
    },
  );
}

export async function triggerAndroidAppBuild(
  actor: VerifiedPlatformActor,
  schoolAppId: string,
  rawInput?: unknown,
) {
  const input = rawInput ? androidBuildTriggerSchema.parse(rawInput) : {};
  const queued = await withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.build_android");
      await enableDirectoryRead(tx);

      const application = await tx.schoolApplication.findUnique({
        where: { id: schoolAppId },
        include: { identifier: true, configuration: true, branding: true, school: true, features: true },
      });
      if (!application?.identifier || !application.configuration) {
        throw httpError("Application identity and configuration must be complete.", 409, "PRECONDITION_FAILED");
      }

      if (input.incrementVersionCode || input.bumpVersionName) {
        const nextVersionCode = application.configuration.androidVersionCode + 1;
        const nextVersionName = input.bumpVersionName ?? application.configuration.applicationVersion;
        const nextSnapshot = {
          ...(application.configuration.configurationSnapshot as Record<string, unknown>),
          version: nextVersionName,
          versionCode: nextVersionCode,
        };
        await tx.schoolApplicationConfiguration.update({
          where: { applicationId: application.id },
          data: {
            applicationVersion: nextVersionName,
            androidVersionCode: nextVersionCode,
            configurationRevision: { increment: 1 },
            configurationSnapshot: nextSnapshot as Prisma.InputJsonValue,
          },
        });
        await tx.applicationVersion.create({
          data: {
            id: randomUUID(),
            schoolId: application.schoolId,
            applicationId: application.id,
            versionName: nextVersionName,
            versionCode: nextVersionCode,
            brandingVersion: application.branding?.brandingVersion ?? 1,
            configurationRevision: application.configuration.configurationRevision + 1,
            snapshot: nextSnapshot as Prisma.InputJsonValue,
          },
        });
      }

      const latestVersion = await tx.applicationVersion.findFirst({
        where: { applicationId: schoolAppId },
        orderBy: { versionCode: "desc" },
      });
      if (!latestVersion) throw httpError("No immutable application version exists.", 409, "NO_VERSION");

      const snapshotObj = (latestVersion.snapshot ?? {}) as Record<string, unknown>;
      const snapshotHash = computeConfigurationSnapshotHash(snapshotObj);
      const idempotencyKey =
        input.idempotencyKey ?? `${schoolAppId}:android:${latestVersion.versionCode}:${latestVersion.id}`;

      const existingJob = await tx.applicationBuildJob.findUnique({
        where: { idempotencyKey },
        include: { androidBuild: true },
      });
      if (existingJob?.androidBuild) {
        const dispatch = existingJob.status === "QUEUED" && existingJob.androidBuild.status === "QUEUED"
          ? {
              schoolId: application.schoolId,
              applicationId: application.id,
              buildId: existingJob.androidBuild.id,
              versionId: latestVersion.id,
              jobId: existingJob.id,
            }
          : null;
        return { build: existingJob.androidBuild, dispatch };
      }

      const buildId = randomUUID();
      const jobId = randomUUID();
      const build = await tx.androidBuild.create({
        data: {
          id: buildId,
          schoolId: application.schoolId,
          applicationId: application.id,
          versionId: latestVersion.id,
          status: "QUEUED",
          snapshotHash,
        },
      });
      await tx.applicationBuildJob.create({
        data: {
          id: jobId,
          schoolId: application.schoolId,
          applicationId: application.id,
          androidBuildId: buildId,
          buildType: "ANDROID",
          queueName: "arclivo-mobile-app-builds",
          status: "QUEUED",
          idempotencyKey,
          payloadJson: {
            schoolId: application.schoolId,
            applicationId: application.id,
            buildId,
            versionId: latestVersion.id,
          },
        },
      });
      await tx.applicationBuildLog.create({
        data: {
          id: randomUUID(),
          schoolId: application.schoolId,
          applicationId: application.id,
          buildId,
          stage: "QUEUED",
          level: "INFO",
          message: sanitizeBuildLogMessage(`Android build queued for ${application.identifier.androidPackage} v${latestVersion.versionName} (${latestVersion.versionCode}).`),
        },
      });
      await tx.schoolApplication.update({
        where: { id: application.id },
        data: { status: "BUILDING" },
      });

      const dispatch = {
        schoolId: application.schoolId,
        applicationId: application.id,
        buildId,
        versionId: latestVersion.id,
        jobId,
      };

      await recordAudit(tx, {
        schoolId: application.schoolId,
        applicationId: application.id,
        actorId: actor.userId,
        action: "ANDROID_BUILD_QUEUED",
        entityType: "AndroidBuild",
        entityId: buildId,
        metadata: { versionCode: latestVersion.versionCode, snapshotHash },
      });

      return { build, dispatch };
    },
  );
  const dispatchStatus = queued.dispatch
    ? await dispatchQueuedAndroidBuild(actor, queued.dispatch)
    : "ALREADY_PROCESSED";
  return {
    ...queued.build,
    ...(dispatchStatus === "FAILED_DEPENDENCY"
      ? {
          status: "FAILED" as const,
          failureReason: process.env.REDIS_URL
            ? "The Android build queue is unavailable. The build request was saved, but APK compilation did not start. Verify Redis connectivity and retry."
            : "REDIS_URL is not configured. The build request was saved, but APK compilation did not start. Configure the Redis build queue and retry.",
        }
      : {}),
    dispatchStatus,
  };
}

export async function generateSchoolPwaPackage(actor: VerifiedPlatformActor, schoolAppId: string) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.generate_pwa");
      await enableDirectoryRead(tx);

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
      if (!application?.identifier || !application.configuration || !application.branding) {
        throw httpError("Application identity, branding, and configuration must be complete.", 409, "PRECONDITION_FAILED");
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
      const generated = generatePwaManifest(config, stableId, application.school.slug);
      const existingManifest = await tx.pWAManifestConfiguration.findUnique({
        where: { applicationId: schoolAppId },
      });
      const assetVersion = (existingManifest?.assetVersion ?? 0) + 1;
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

      const { generatedAssetCount } = await syncGeneratedAssetsAndPreviews(tx, {
        schoolId: application.schoolId,
        schoolName: application.school.name,
        schoolCode: application.school.schoolCode,
        applicationId: application.id,
        applicationName: application.applicationName,
        shortName: application.shortName,
        primaryColor: application.branding.primaryColor,
        secondaryColor: application.branding.secondaryColor,
        backgroundColor: application.branding.backgroundColor,
        darkThemeEnabled: application.branding.darkThemeEnabled,
        brandingVersion: application.branding.brandingVersion,
        androidPackage: application.identifier.androidPackage,
        version: application.configuration.applicationVersion,
        versionCode: application.configuration.androidVersionCode,
        enabledFeatures: application.features.filter((f) => f.enabled).map((f) => f.featureKey),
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
          payloadJson: { applicationId: schoolAppId, assetVersion, generatedAssetCount },
          startedAt: new Date(),
          completedAt: new Date(),
        },
      });

      await recordAudit(tx, {
        schoolId: application.schoolId,
        applicationId: application.id,
        actorId: actor.userId,
        action: "PWA_CONFIGURATION_GENERATED",
        entityType: "PWAManifestConfiguration",
        entityId: result.id,
        metadata: { assetVersion, scope: generated.scope, generatedAssetCount },
      });

      return {
        manifest: result,
        manifestJson,
        generatedAssetCount,
        sha256: createHash("sha256").update(JSON.stringify(manifestJson)).digest("hex"),
      };
    },
  );
}

export async function listBuildQueueAndLogs(
  actor: VerifiedPlatformActor,
  options?: { schoolAppId?: string; limit?: number },
) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.view");
      await enableDirectoryRead(tx);
      const canViewLogs = (
        await authorizeMobileAppPermission(tx, actor, "platform.mobile_apps.view_build_logs")
      ).allowed;

      const limit = Math.min(100, Math.max(1, options?.limit ?? 50));
      const whereApp = options?.schoolAppId ? { applicationId: options.schoolAppId } : {};

      const [builds, jobs, logs] = await Promise.all([
        tx.androidBuild.findMany({
          where: whereApp,
          orderBy: { createdAt: "desc" },
          take: limit,
          include: {
            application: { select: { id: true, applicationName: true, slug: true } },
            school: { select: { id: true, name: true, schoolCode: true } },
            version: { select: { versionName: true, versionCode: true } },
            artifacts: true,
          },
        }),
        tx.applicationBuildJob.findMany({
          where: whereApp,
          orderBy: { createdAt: "desc" },
          take: limit,
        }),
        canViewLogs
          ? tx.applicationBuildLog.findMany({
              where: whereApp,
              orderBy: { createdAt: "desc" },
              take: 200,
            })
          : Promise.resolve([]),
      ]);

      return {
        builds: builds.map((b) => ({
          ...b,
          artifacts: b.artifacts.map((art) => ({ ...art, fileSizeBytes: art.fileSizeBytes.toString() })),
        })),
        jobs,
        logs,
        logsAuthorized: canViewLogs,
      };
    },
  );
}

export async function getAndroidBuildDetail(actor: VerifiedPlatformActor, buildId: string) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.view");
      await enableDirectoryRead(tx);
      const canViewLogs = (
        await authorizeMobileAppPermission(tx, actor, "platform.mobile_apps.view_build_logs")
      ).allowed;

      const build = await tx.androidBuild.findUnique({
        where: { id: buildId },
        include: {
          application: { select: { id: true, applicationName: true, shortName: true, slug: true } },
          school: { select: { id: true, name: true, schoolCode: true } },
          version: true,
          artifacts: true,
          buildJobs: { orderBy: { createdAt: "desc" } },
          ...(canViewLogs ? { buildLogs: { orderBy: { createdAt: "asc" } } } : {}),
        },
      });
      if (!build) throw httpError("Build not found.", 404, "NOT_FOUND");
      return {
        ...build,
        artifacts: build.artifacts.map((art) => ({ ...art, fileSizeBytes: art.fileSizeBytes.toString() })),
        logsAuthorized: canViewLogs,
      };
    },
  );
}

export async function cancelAndroidBuild(actor: VerifiedPlatformActor, buildId: string) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.cancel_build");
      await enableDirectoryRead(tx);

      const build = await tx.androidBuild.findUnique({ where: { id: buildId } });
      if (!build) throw httpError("Build not found.", 404, "NOT_FOUND");
      if (["COMPLETED", "FAILED", "CANCELLED"].includes(build.status)) return build;

      const updated = await tx.androidBuild.update({
        where: { id: buildId },
        data: {
          status: "CANCELLED",
          failureReason: "Cancelled by authorized platform administrator.",
          buildCompletedAt: new Date(),
        },
      });
      await tx.applicationBuildJob.updateMany({
        where: { androidBuildId: buildId, status: { notIn: ["COMPLETED", "FAILED", "CANCELLED"] } },
        data: { status: "CANCELLED", completedAt: new Date() },
      });
      await tx.applicationBuildLog.create({
        data: {
          id: randomUUID(),
          schoolId: build.schoolId,
          applicationId: build.applicationId,
          buildId,
          message: "Build cancelled by an authorized platform administrator.",
          stage: "CANCELLED",
          level: "INFO",
        },
      });
      await recordAudit(tx, {
        schoolId: build.schoolId,
        applicationId: build.applicationId,
        actorId: actor.userId,
        action: "ANDROID_BUILD_CANCELLED",
        entityType: "AndroidBuild",
        entityId: buildId,
      });
      return updated;
    },
  );
}

export async function retryAndroidBuild(actor: VerifiedPlatformActor, buildId: string) {
  const queued = await withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.retry_build");
      await enableDirectoryRead(tx);

      const build = await tx.androidBuild.findUnique({ where: { id: buildId }, include: { version: true } });
      if (!build) throw httpError("Build not found.", 404, "NOT_FOUND");
      if (!["FAILED", "CANCELLED"].includes(build.status)) {
        throw httpError("Only failed or cancelled builds can be retried.", 409, "CONFLICT");
      }

      const jobId = randomUUID();
      const key = `${build.applicationId}:android:${build.version.versionCode}:${build.versionId}:retry:${buildId}:${jobId}`;
      await tx.androidBuild.update({
        where: { id: buildId },
        data: { status: "QUEUED", failureReason: null, buildStartedAt: null, buildCompletedAt: null },
      });
      const job = await tx.applicationBuildJob.create({
        data: {
          id: jobId,
          schoolId: build.schoolId,
          applicationId: build.applicationId,
          androidBuildId: buildId,
          buildType: "ANDROID",
          queueName: "arclivo-mobile-app-builds",
          status: "QUEUED",
          idempotencyKey: key,
          payloadJson: {
            schoolId: build.schoolId,
            applicationId: build.applicationId,
            buildId,
            versionId: build.versionId,
            jobId,
          },
        },
      });
      await tx.applicationBuildLog.create({
        data: {
          id: randomUUID(),
          schoolId: build.schoolId,
          applicationId: build.applicationId,
          buildId,
          message: "Build re-queued by authorized platform administrator.",
          stage: "QUEUED",
          level: "INFO",
        },
      });
      await tx.schoolApplication.update({ where: { id: build.applicationId }, data: { status: "BUILDING" } });

      const dispatch = {
        schoolId: build.schoolId,
        applicationId: build.applicationId,
        buildId,
        versionId: build.versionId,
        jobId,
      };

      await recordAudit(tx, {
        schoolId: build.schoolId,
        applicationId: build.applicationId,
        actorId: actor.userId,
        action: "ANDROID_BUILD_RETRIED",
        entityType: "AndroidBuild",
        entityId: buildId,
      });

      return { job, dispatch };
    },
  );
  const dispatchStatus = await dispatchQueuedAndroidBuild(actor, queued.dispatch);
  return {
    ...queued.job,
    ...(dispatchStatus === "FAILED_DEPENDENCY"
      ? {
          status: "FAILED" as const,
          failureReason: process.env.REDIS_URL
            ? "The Android build queue is unavailable. The build request was saved, but APK compilation did not start. Verify Redis connectivity and retry."
            : "REDIS_URL is not configured. The build request was saved, but APK compilation did not start. Configure the Redis build queue and retry.",
        }
      : {}),
    dispatchStatus,
  };
}

export async function getOrProvisionSigningKey(
  actor: VerifiedPlatformActor,
  schoolAppId: string,
  rawInput?: unknown,
) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.manage_signing");
      await enableDirectoryRead(tx);

      const app = await tx.schoolApplication.findUnique({
        where: { id: schoolAppId },
        include: { identifier: true, signingKeys: { orderBy: { createdAt: "desc" } } },
      });
      if (!app || !app.identifier) throw httpError("School application not found.", 404, "NOT_FOUND");

      if (!rawInput) {
        const current = app.signingKeys[0] ?? null;
        return {
          applicationId: app.id,
          androidPackage: app.identifier.androidPackage,
          signingKey: current
            ? {
                id: current.id,
                provider: current.provider,
                certificateFingerprint: current.certificateFingerprint,
                ownershipDocumented: current.ownershipDocumented,
                maskedKeyRef: maskKeyRef(current.encryptedSecretKeyRef),
                createdAt: current.createdAt.toISOString(),
                rotatedAt: current.rotatedAt?.toISOString() ?? null,
              }
            : null,
        };
      }

      const input = signingKeyProvisionSchema.parse(rawInput);
      const existing = app.signingKeys[0] ?? null;
      if (input.rotate) {
        throw httpError("Signing key rotation requires a replacement keystore and a verified signed build; no key material or identity was changed.", 409, "VERIFIED_REPLACEMENT_REQUIRED");
      }
      if (!existing) {
        throw httpError("No verified signing identity is recorded. It is recorded only after the configured signer produces an APK whose certificate is verified.", 409, "SIGNING_IDENTITY_UNVERIFIED");
      }
      if (existing.encryptedSecretKeyRef.startsWith("vps-keystore://") || existing.encryptedSecretKeyRef.startsWith("hsm://arclivo-signing/")) {
        throw httpError("The stored signing reference is not a verified keystore identity yet. Complete a signed build before confirming or rotating it.", 409, "SIGNING_IDENTITY_UNVERIFIED");
      }
      const signingKey = input.ownershipConfirmed && !existing.ownershipDocumented
        ? await tx.androidSigningKeyReference.update({ where: { id: existing.id }, data: { ownershipDocumented: true } })
        : existing;
      if (input.ownershipConfirmed && !existing.ownershipDocumented) {
        await recordAudit(tx, {
          schoolId: app.schoolId,
          applicationId: app.id,
          actorId: actor.userId,
          action: "ANDROID_SIGNING_OWNERSHIP_CONFIRMED",
          entityType: "AndroidSigningKeyReference",
          entityId: signingKey.id,
          metadata: { certificateFingerprint: signingKey.certificateFingerprint, reason: input.reason ?? null },
        });
      }

      return {
        applicationId: app.id,
        androidPackage: app.identifier.androidPackage,
        signingKey: {
          id: signingKey.id,
          provider: signingKey.provider,
          certificateFingerprint: signingKey.certificateFingerprint,
          ownershipDocumented: signingKey.ownershipDocumented,
          maskedKeyRef: maskKeyRef(signingKey.encryptedSecretKeyRef),
          createdAt: signingKey.createdAt.toISOString(),
          rotatedAt: signingKey.rotatedAt?.toISOString() ?? null,
        },
      };
    },
  );
}

export async function loadAuthenticatedBrandAsset(
  actor: VerifiedPlatformActor,
  schoolAppId: string,
  assetKind: string,
): Promise<{ bytes: Buffer; mimeType: string } | null> {
  const asset = await withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.view");
      await enableDirectoryRead(tx);
      const found = await tx.pWAGeneratedAsset.findFirst({
        where: { applicationId: schoolAppId, assetKind },
        orderBy: { createdAt: "desc" },
      });
      return found;
    },
  );
  if (!asset) return null;
  const bytes = await readStoredSchoolAssetBytes(asset.schoolId, asset.relativePath);
  if (!bytes) return null;
  return { bytes, mimeType: asset.mimeType };
}

export async function openAuthenticatedAndroidArtifact(actor: VerifiedPlatformActor, buildId: string) {
  const record = await withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.download_artifacts");
      await enableDirectoryRead(tx);
      const artifact = await tx.androidBuildArtifact.findFirst({
        where: { buildId },
        include: { build: { include: { application: { select: { applicationName: true } } } } },
      });
      if (!artifact) throw httpError("Android artifact not found for build.", 404, "NOT_FOUND");
      await recordAudit(tx, {
        schoolId: artifact.schoolId,
        applicationId: artifact.build.applicationId,
        actorId: actor.userId,
        action: "ANDROID_ARTIFACT_DOWNLOADED",
        entityType: "AndroidBuildArtifact",
        entityId: artifact.id,
        metadata: { buildId, versionCode: artifact.versionCode, sha256: artifact.sha256 },
      });
      return artifact;
    },
  );

  const verified = await openVerifiedApk(record);
  const fileName = safeApkFilename(record.build.application.applicationName, record.versionName);
  return { ...verified, fileName, sha256: record.sha256 };
}

export async function getGlobalMobileAppsSettings(actor: VerifiedPlatformActor) {
  const preflight = await runAndroidBuildPreflight();
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.view");
      return {
        preflight,
        queueName: "arclivo-mobile-app-builds",
        defaultConcurrency: Number(process.env.MOBILE_BUILD_CONCURRENCY ?? 1),
        defaultApiBaseUrl: getDefaultApiBaseUrl(),
        featureCatalog: APPLICATION_FEATURE_CATALOG,
        signingRestrictedToPermission: "platform.mobile_apps.manage_signing",
      };
    },
  );
}

export async function getPublicSchoolAppConfig(params: {
  schoolId?: string | null;
  schoolSlug?: string | null;
  androidPackage?: string | null;
}) {
  const prisma = getPrismaClient();
  let resolvedSchoolId: string | null = params.schoolId ?? null;

  if (!resolvedSchoolId && params.schoolSlug) {
    const school = await prisma.school.findUnique({
      where: { slug: params.schoolSlug },
      select: { id: true, status: true },
    });
    if (!school || !["ACTIVE", "TRIAL"].includes(school.status)) return null;
    resolvedSchoolId = school.id;
  }

  if (!resolvedSchoolId && params.androidPackage) {
    const identified = await prisma.applicationIdentifier.findUnique({
      where: { androidPackage: params.androidPackage },
      select: { schoolId: true },
    });
    resolvedSchoolId = identified?.schoolId ?? null;
  }

  if (!resolvedSchoolId) return null;

  return withTenantTransaction(prisma, { schoolId: resolvedSchoolId }, async (tx) => {
    const application = await tx.schoolApplication.findUnique({
      where: { schoolId: resolvedSchoolId! },
      select: {
        id: true,
        applicationName: true,
        shortName: true,
        status: true,
        slug: true,
        schoolId: true,
        school: { select: { name: true, schoolCode: true, status: true } },
        identifier: { select: { androidPackage: true, pwaStableId: true } },
        branding: {
          select: {
            primaryColor: true,
            secondaryColor: true,
            backgroundColor: true,
            darkThemeEnabled: true,
            supportEmail: true,
            supportPhone: true,
          },
        },
        features: { where: { enabled: true }, select: { featureKey: true } },
        configuration: {
          select: { applicationVersion: true, androidVersionCode: true, apiBaseUrl: true, approvedStartUrl: true },
        },
      },
    });
    if (!application || !["ACTIVE", "TRIAL"].includes(application.school.status)) return null;
    if (application.status === "SUSPENDED" || application.status === "ARCHIVED") return null;

    return {
      schoolId: application.schoolId,
      schoolCode: application.school.schoolCode,
      schoolName: application.school.name,
      schoolSlug: application.slug,
      applicationId: application.id,
      applicationName: application.applicationName,
      shortName: application.shortName,
      androidPackage: application.identifier?.androidPackage ?? null,
      pwaStableId: application.identifier?.pwaStableId ?? null,
      version: application.configuration?.applicationVersion ?? "1.0.0",
      versionCode: application.configuration?.androidVersionCode ?? 1,
      branding: application.branding
        ? {
            primaryColor: application.branding.primaryColor,
            secondaryColor: application.branding.secondaryColor,
            backgroundColor: application.branding.backgroundColor,
            darkThemeEnabled: application.branding.darkThemeEnabled,
            supportEmail: application.branding.supportEmail,
            supportPhone: application.branding.supportPhone,
          }
        : null,
      startUrl: application.configuration?.approvedStartUrl ?? `/app/${application.slug}/launch`,
      enabledFeatures: application.features.map((f) => f.featureKey),
    };
  });
}

export async function listPlatformReleases(
  actor: VerifiedPlatformActor,
  filters?: { status?: string | null; platform?: string | null; page?: number },
) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.view");
      await enableDirectoryRead(tx);
      const releases = await tx.schoolApplicationRelease.findMany({
        where: {
          ...(filters?.status ? { status: filters.status as never } : {}),
          ...(filters?.platform ? { platform: filters.platform as never } : {}),
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: filters?.page ? (filters.page - 1) * 25 : 0,
        take: filters?.page ? 26 : 100,
        include: {
          application: { select: { id: true, applicationName: true, slug: true } },
          school: { select: { id: true, name: true, schoolCode: true } },
        },
      });
      return releases.map((r) => ({
        id: r.id,
        releaseIdentifier: r.releaseIdentifier,
        applicationId: r.applicationId,
        applicationName: r.application.applicationName,
        schoolId: r.schoolId,
        schoolName: r.school.name,
        schoolCode: r.school.schoolCode,
        platform: r.platform,
        status: r.status,
        versionName: r.versionName,
        versionCode: r.versionCode,
        verificationPassed: r.verificationPassed,
        lockVersion: r.lockVersion,
        scheduledAt: r.scheduledAt?.toISOString() ?? null,
        approvedAt: r.approvedAt?.toISOString() ?? null,
        publishedAt: r.publishedAt?.toISOString() ?? null,
        withdrawnAt: r.withdrawnAt?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
      }));
    },
  );
}

export async function getPlatformReleaseDetail(actor: VerifiedPlatformActor, releaseId: string) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.view");
      await enableDirectoryRead(tx);
      const release = await tx.schoolApplicationRelease.findUnique({
        where: { id: releaseId },
        include: {
          school: { select: { id: true, name: true, schoolCode: true, slug: true } },
          application: {
            select: {
              id: true,
              applicationName: true,
              shortName: true,
              identifier: { select: { androidPackage: true, pwaStableId: true } },
            },
          },
          approvals: { orderBy: { createdAt: "desc" } },
          history: { orderBy: { createdAt: "desc" } },
        },
      });
      if (!release) throw httpError("Release not found.", 404, "NOT_FOUND");
      return release;
    },
  );
}

export async function getOrUpdateSchoolVersionPolicies(
  actor: VerifiedPlatformActor,
  schoolAppId: string,
  rawUpdate?: unknown,
) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(
        tx,
        actor,
        rawUpdate ? "platform.mobile_apps.manage_distribution" : "platform.mobile_apps.view",
      );
      await enableDirectoryRead(tx);
      const app = await tx.schoolApplication.findUnique({
        where: { id: schoolAppId },
        select: {
          id: true,
          schoolId: true,
          applicationName: true,
          configuration: { select: { applicationVersion: true, androidVersionCode: true } },
          versionPolicies: true,
          releaseHistory: { orderBy: { createdAt: "desc" }, take: 50 },
          releases: { orderBy: { createdAt: "desc" }, take: 25 },
        },
      });
      if (!app) throw httpError("School application not found.", 404, "NOT_FOUND");

      if (rawUpdate !== undefined) {
        const parsed = versionUpdatePolicySchema.parse(rawUpdate);
        await tx.$queryRaw`SELECT set_config('app.current_school_id', ${app.schoolId}, true)`;
        if (parsed.platform === "ANDROID" && parsed.minimumSupportedVersionCode > 1) {
          const active = await tx.schoolApplicationRelease.findFirst({
            where: { applicationId: schoolAppId, platform: "ANDROID", status: "PUBLISHED" },
            orderBy: { publishedAt: "desc" },
            select: { versionCode: true },
          });
          if (!active?.versionCode || parsed.minimumSupportedVersionCode > active.versionCode) {
            throw httpError(
              "Publish a compatible Android release before raising minimum supported version code.",
              409,
              "NO_COMPATIBLE_RELEASE",
            );
          }
        }

        const updatedPolicy = await tx.applicationVersionPolicy.upsert({
          where: {
            applicationId_platform: { applicationId: schoolAppId, platform: parsed.platform },
          },
          create: {
            id: randomUUID(),
            schoolId: app.schoolId,
            applicationId: schoolAppId,
            platform: parsed.platform,
            minimumSupportedVersionCode: parsed.minimumSupportedVersionCode,
            policy: parsed.policy,
          },
          update: {
            minimumSupportedVersionCode: parsed.minimumSupportedVersionCode,
            policy: parsed.policy,
          },
        });

        await recordAudit(tx, {
          schoolId: app.schoolId,
          applicationId: schoolAppId,
          actorId: actor.userId,
          action: "VERSION_UPDATE_POLICY_SAVED",
          entityType: "ApplicationVersionPolicy",
          entityId: updatedPolicy.id,
          metadata: parsed,
        });

        const freshPolicies = await tx.applicationVersionPolicy.findMany({
          where: { applicationId: schoolAppId },
        });
        return {
          applicationId: app.id,
          applicationName: app.applicationName,
          configuration: app.configuration,
          policies: freshPolicies,
          releaseHistory: app.releaseHistory,
          releases: app.releases,
        };
      }

      return {
        applicationId: app.id,
        applicationName: app.applicationName,
        configuration: app.configuration,
        policies: app.versionPolicies,
        releaseHistory: app.releaseHistory,
        releases: app.releases,
      };
    },
  );
}

export async function getPlatformDistributionSettings(actor: VerifiedPlatformActor) {
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
    async (tx) => {
      await assertMobileAppPermission(tx, actor, "platform.mobile_apps.view");
      await enableDirectoryRead(tx);
      const configs = await tx.applicationDistributionConfiguration.findMany({
        orderBy: { updatedAt: "desc" },
        include: {
          application: {
            select: {
              id: true,
              applicationName: true,
              slug: true,
              school: {
                select: {
                  id: true,
                  name: true,
                  schoolCode: true,
                  domains: {
                    where: { isActive: true, verificationStatus: "VERIFIED" },
                    select: { normalizedHostname: true, certificateStatus: true },
                    take: 3,
                  },
                },
              },
            },
          },
        },
      });
      return {
        defaultRetentionDays: 365,
        defaultPoweredByEnabled: true,
        requiresVerifiedHttpsDomain: true,
        configurations: configs.map((c) => ({
          id: c.id,
          applicationId: c.applicationId,
          applicationName: c.application.applicationName,
          schoolName: c.application.school.name,
          schoolCode: c.application.school.schoolCode,
          publicDownloadsEnabled: c.publicDownloadsEnabled,
          poweredByEnabled: c.poweredByEnabled,
          retentionDays: c.retentionDays,
          verifiedDomains: c.application.school.domains,
          hasActiveAndroidRelease: Boolean(c.activeAndroidReleaseId),
          hasActiveIphoneRelease: Boolean(c.activeIphoneReleaseId),
          revision: c.revision,
        })),
      };
    },
  );
}
