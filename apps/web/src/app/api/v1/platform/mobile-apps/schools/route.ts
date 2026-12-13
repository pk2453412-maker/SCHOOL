import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED","Platform authentication required.",401);
  try {
    const schools = await withPlatformTransaction(
      getPrismaClient(),
      { userId:actor.userId, platformMembershipId:actor.platformMembershipId! },
      async (tx) => {
        const decision = await authorizePlatformPermissionInTransaction(tx,{actor,permission:"platform.mobile.view"});
        if (!decision.allowed) throw Object.assign(new Error("Denied."),{status:403});
        await tx.$queryRaw`SELECT set_config('app.mobile_app_directory_read', 'enabled', true)`;
        return tx.school.findMany({
          where:{status:{in:["TRIAL","ACTIVE"]}},
          orderBy:{name:"asc"},
          select:{id:true,name:true,schoolCode:true,slug:true,status:true},
        });
      },
    );
    return successResponse(schools);
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as Error & {status?:number}).status) : 500;
    return errorResponse("SCHOOL_LIST_FAILED",error instanceof Error ? error.message : "Failed to load schools.",status);
  }
}
