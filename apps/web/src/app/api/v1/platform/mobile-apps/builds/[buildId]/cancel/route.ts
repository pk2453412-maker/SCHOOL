import { type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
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
        const build = await tx.androidBuild.findUnique({where:{id:buildId}});
        if (!build) throw Object.assign(new Error("Build not found."),{status:404});
        if (["COMPLETED","FAILED","CANCELLED"].includes(build.status)) return build;
        const updated = await tx.androidBuild.update({where:{id:buildId},data:{status:"CANCELLED",failureReason:"Cancelled by authorized platform administrator.",buildCompletedAt:new Date()}});
        await tx.applicationBuildJob.updateMany({where:{androidBuildId:buildId,status:{notIn:["COMPLETED","FAILED","CANCELLED"]}},data:{status:"CANCELLED",completedAt:new Date()}});
        await tx.applicationBuildLog.create({data:{id:randomUUID(),schoolId:build.schoolId,applicationId:build.applicationId,buildId,message:"Build cancelled by an authorized platform administrator.",stage:"CANCELLED",level:"INFO"}});
        return updated;
      },
    );
    return successResponse(result);
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as Error & {status?:number}).status) : 500;
    return errorResponse("BUILD_CANCEL_FAILED",error instanceof Error ? error.message : "Failed to cancel build.",status);
  }
}
