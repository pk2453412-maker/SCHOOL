import { consumeLoginRateLimit, rotateTotpRecoveryCodes, AuthenticationError } from "@arclivo/auth";
import { getServerEnv } from "@arclivo/config/server-env";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { z } from "zod";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { companyTransaction } from "@/server/platform/company-access";
import { respondPlatformError } from "@/server/platform/platform-api";

const input = z.object({ currentPassword: z.string().min(1).max(256), code: z.string().regex(/^\d{6}$/) }).strict();

export async function PATCH(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to manage authenticator settings.", 401);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("INVALID_INPUT", "Enter your current password and authenticator code.", 400);
  const limit = await consumeLoginRateLimit(getServerEnv().REDIS_URL, "company-recovery-rotation:" + actor.userId, 5, 300);
  if (!limit.allowed) return errorResponse("TOO_MANY_ATTEMPTS", "Wait a few minutes before trying again.", 429);
  try {
    const result = await companyTransaction(actor, "platform.schools.view", async (tx, membershipId) => {
      await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: membershipId }, {
        action: "company.two_factor.recovery_codes_rotated", entityType: "PlatformMembership", entityId: membershipId,
      });
      return rotateTotpRecoveryCodes(actor.userId, parsed.data.currentPassword, parsed.data.code);
    });
    const response = successResponse(result);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    if (error instanceof AuthenticationError) return errorResponse("REAUTHENTICATION_REQUIRED", "The password or authenticator code is incorrect.", 401);
    return respondPlatformError(error);
  }
}
