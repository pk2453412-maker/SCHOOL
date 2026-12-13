import { type NextRequest } from "next/server";
import {
  mobileLogoutSchema,
  revokeAllSessionsForUser,
  revokeAuthSessionById,
} from "@arclivo/auth";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActorWithSession } from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    return errorResponse("UNAUTHENTICATED", "No active session to sign out.", 401);
  }
  const parsed = mobileLogoutSchema.safeParse(await request.json().catch(() => ({})));
  const allDevices = parsed.success ? parsed.data.allDevices : false;
  const targetDeviceKeyId = parsed.success
    ? parsed.data.deviceKeyId ?? verified.session.deviceKeyId
    : verified.session.deviceKeyId;

  await withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: verified.actor.schoolId!,
      actorId: verified.actor.userId,
      actorMembershipId: verified.actor.membershipId!,
    },
    async (tx) => {
      await tx.mobileDeviceRegistration
        .updateMany({
          where: {
            schoolId: verified.actor.schoolId!,
            userId: verified.actor.userId,
            isActive: true,
            ...(!allDevices && targetDeviceKeyId ? { deviceKeyId: targetDeviceKeyId } : {}),
          },
          data: { isActive: false, revokedAt: new Date() },
        })
        .catch(() => undefined);
    },
  );

  if (allDevices) {
    const revokedCount = await revokeAllSessionsForUser(
      verified.actor.userId,
      "mobile_logout_all_devices",
    );
    return successResponse({ authenticated: false, allDevices: true, revokedCount });
  }

  await revokeAuthSessionById(verified.session.sessionId, "mobile_logout");
  return successResponse({ authenticated: false, allDevices: false });
}
