import { type NextRequest } from "next/server";
import {
  listUserActiveSessions,
  listUserActiveSessionsBySessionId,
  revokeOwnAuthSession,
  revokeOwnAuthSessionBySessionId,
} from "@arclivo/auth";
import { z } from "zod";
import { errorResponse, successResponse } from "@/server/api-response";
import {
  getVerifiedPlatformActor,
  getVerifiedRequestSession,
} from "@/server/authorization-context";

export const dynamic = "force-dynamic";

export async function GET() {
  const [actor, verified] = await Promise.all([
    getVerifiedPlatformActor(),
    getVerifiedRequestSession(),
  ]);
  if (!actor || !verified) {
    return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  }
  const sessions = verified.rawSessionToken
    ? await listUserActiveSessions(verified.rawSessionToken)
    : await listUserActiveSessionsBySessionId(verified.session.sessionId);
  return successResponse({ sessions });
}

export async function DELETE(request: NextRequest) {
  const [actor, verified] = await Promise.all([
    getVerifiedPlatformActor(),
    getVerifiedRequestSession(),
  ]);
  if (!actor || !verified) {
    return errorResponse("UNAUTHENTICATED", "Platform authentication required.", 401);
  }
  const parsed = z
    .object({ sessionId: z.string().uuid() })
    .strict()
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errorResponse("INVALID_INPUT", "Invalid session identifier.", 400);
  }
  const revoked = verified.rawSessionToken
    ? await revokeOwnAuthSession(verified.rawSessionToken, parsed.data.sessionId)
    : await revokeOwnAuthSessionBySessionId(verified.session.sessionId, parsed.data.sessionId);
  if (!revoked) {
    return errorResponse(
      "CONFLICT",
      "Cannot revoke current or missing session from this action.",
      409,
    );
  }
  return successResponse({ revoked: true, sessionId: parsed.data.sessionId });
}
