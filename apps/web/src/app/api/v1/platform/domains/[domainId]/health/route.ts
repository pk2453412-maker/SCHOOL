import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPrismaClient } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction } from "@arclivo/permissions/server";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ domainId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const { domainId } = await params;
    const result = await withPlatformTransaction(
      getPrismaClient(),
      { userId: actor.userId, platformMembershipId: actor.platformMembershipId! },
      async (tx) => {
        const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission: "platform.domains.monitor" });
        if (!decision.allowed || decision.scope !== "PLATFORM") throw new Error("FORBIDDEN");
        return tx.domainHealthSnapshot.findMany({
          where: { domainId },
          orderBy: { checkedAt: "desc" },
          take: 100,
        });
      },
    );
    return successResponse(result);
  } catch (error) {
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return errorResponse("FORBIDDEN", "This domain health record is not authorized.", 403);
    }
    throw error;
  }
}
