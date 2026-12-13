import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import Redis from "ioredis";
import { Queue } from "bullmq";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ buildId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED","Platform authentication required.",401);
  const { buildId } = await context.params;
  try {
    const result = await withPlatformTransaction(
      getPrismaClient(),
      {userId:actor.userId,platformMembershipId:actor.platformMembershipId!},
      async (tx) => {
        const decision = await authorizePlatformPermissionInTransaction(tx,{actor,permission:"platform.mobile.manage"});
        if (!decision.allowed) throw Object.assign(new Error("Denied."),{status:403});
        const build = await tx.androidBuild.findUnique({where:{id:buildId},include:{version:true}});
        if (!build) throw Object.assign(new Error("Build not found."),{status:404});
        if (!["FAILED","CANCELLED"].includes(build.status)) throw Object.assign(new Error("Only failed or cancelled builds can be retried."),{status:409});

        const jobId = randomUUID();
        const key = `${build.applicationId}:android:${build.version.versionCode}:${build.versionId}:retry:${buildId}:${jobId}`;
        await tx.androidBuild.update({where:{id:buildId},data:{status:"QUEUED",failureReason:null,buildStartedAt:null,buildCompletedAt:null}});
        const job = await tx.applicationBuildJob.create({data:{id:jobId,schoolId:build.schoolId,applicationId:build.applicationId,androidBuildId:buildId,buildType:"ANDROID",queueName:"arclivo-mobile-app-builds",status:"QUEUED",idempotencyKey:key,payloadJson:{schoolId:build.schoolId,applicationId:build.applicationId,buildId,versionId:build.versionId,jobId}}});
        if (process.env.REDIS_URL) {
          const connection = new Redis(process.env.REDIS_URL,{maxRetriesPerRequest:null,lazyConnect:true});
          const queue = new Queue("arclivo-mobile-app-builds",{connection});
          await queue.add("mobile-app.build-android",{schoolId:build.schoolId,applicationId:build.applicationId,buildId,versionId:build.versionId,jobId},{jobId,attempts:2,backoff:{type:"exponential",delay:30_000}});
          await queue.close(); await connection.quit();
        }
        return job;
      },
    );
    return successResponse(result,202);
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as Error & {status?:number}).status) : 500;
    return errorResponse("BUILD_RETRY_FAILED",error instanceof Error ? error.message : "Failed to retry build.",status);
  }
}
