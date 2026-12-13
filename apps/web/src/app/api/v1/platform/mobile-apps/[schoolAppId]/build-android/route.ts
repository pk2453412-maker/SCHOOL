import { randomUUID, createHash } from "node:crypto";
import { type NextRequest } from "next/server";
import Redis from "ioredis";
import { Queue } from "bullmq";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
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
          permission: "platform.mobile.manage",
        });
        if (!decision.allowed) throw Object.assign(new Error("Denied."), { status: 403 });

        await tx.$queryRaw`SELECT set_config('app.mobile_app_directory_read', 'enabled', true)`;
        const application = await tx.schoolApplication.findUnique({
          where: { id: schoolAppId },
          include: { identifier: true, configuration: true, branding: true, school: true },
        });
        if (!application?.identifier || !application.configuration) {
          throw Object.assign(new Error("Application identity and configuration must be complete."), { status: 409 });
        }

        const latestVersion = await tx.applicationVersion.findFirst({
          where: { applicationId: schoolAppId },
          orderBy: { versionCode: "desc" },
        });
        if (!latestVersion) throw Object.assign(new Error("No immutable application version exists."), { status: 409 });

        const snapshotHash = createHash("sha256")
          .update(JSON.stringify(latestVersion.snapshot))
          .digest("hex");
        const buildId = randomUUID();
        const jobId = randomUUID();
        const idempotencyKey = `${schoolAppId}:android:${latestVersion.versionCode}:${latestVersion.id}`;

        const existingJob = await tx.applicationBuildJob.findUnique({
          where: { idempotencyKey },
          include: { androidBuild: true },
        });
        if (existingJob) return existingJob;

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
            message: "Android build job queued.",
          },
        });
        await tx.schoolApplication.update({
          where: { id: application.id },
          data: { status: "BUILDING" },
        });

        if (process.env.REDIS_URL) {
          const connection = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: null, lazyConnect: true });
          const queue = new Queue("arclivo-mobile-app-builds", { connection });
          await queue.add("mobile-app.build-android", {
            schoolId: application.schoolId,
            applicationId: application.id,
            buildId,
            versionId: latestVersion.id,
            jobId,
          }, { jobId, attempts: 2, backoff: { type: "exponential", delay: 30_000 } });
          await queue.close();
          await connection.quit();
        }

        return build;
      },
    );
    return successResponse(result, 202);
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as Error & { status?: number }).status) : 400;
    return errorResponse("ANDROID_BUILD_QUEUE_FAILED", error instanceof Error ? error.message : "Failed to queue build.", status);
  }
}
