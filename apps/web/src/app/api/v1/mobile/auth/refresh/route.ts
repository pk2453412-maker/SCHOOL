import { type NextRequest } from "next/server";
import { mobileRefreshSchema, refreshAuthSession } from "@arclivo/auth";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const parsed = mobileRefreshSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errorResponse("INVALID_REFRESH_REQUEST", "Refresh token is invalid.", 400);
  }

  const forwardAddress =
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();

  const rotated = await refreshAuthSession(parsed.data.refreshToken, {
    ipAddress: forwardAddress ?? undefined,
    userAgent: request.headers.get("user-agent") ?? undefined,
    deviceKeyId: parsed.data.deviceKeyId,
  });

  if (!rotated || !rotated.accessToken || !rotated.rawRefreshToken) {
    return errorResponse(
      "SESSION_EXPIRED",
      "Your mobile session has expired or was revoked. Please sign in again.",
      401,
    );
  }

  return successResponse({
    authenticated: true,
    tokens: {
      accessToken: rotated.accessToken,
      refreshToken: rotated.rawRefreshToken,
      expiresAt: rotated.expiresAt.toISOString(),
      absoluteExpiresAt: rotated.absoluteExpiresAt.toISOString(),
    },
    session: {
      sessionId: rotated.sessionId,
      userId: rotated.userId,
      schoolId: rotated.schoolId,
      membershipId: rotated.membershipId,
      branchId: rotated.branchId,
      authenticationLevel: rotated.authenticationLevel,
    },
  });
}
