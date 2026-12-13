import { type NextRequest } from "next/server";
import { AuthenticationError, verifyTotpChallenge } from "@arclivo/auth";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const session = await verifyTotpChallenge(await request.json().catch(() => null));
    if (!session.accessToken || !session.rawRefreshToken) {
      return errorResponse("AUTH_UNAVAILABLE", "Mobile token issuance is unavailable.", 503);
    }
    return successResponse({
      authenticated: true,
      tokens: {
        accessToken: session.accessToken,
        refreshToken: session.rawRefreshToken,
        expiresAt: session.expiresAt.toISOString(),
        absoluteExpiresAt: session.absoluteExpiresAt.toISOString(),
      },
      session: {
        sessionId: session.sessionId,
        userId: session.userId,
        schoolId: session.schoolId,
        membershipId: session.membershipId,
        branchId: session.branchId,
        authenticationLevel: session.authenticationLevel,
      },
    });
  } catch (error) {
    if (error instanceof AuthenticationError) {
      return errorResponse("AUTHENTICATION_FAILED", "Invalid two-factor verification code.", 401);
    }
    return errorResponse("AUTH_UNAVAILABLE", "Two-factor verification is unavailable.", 503);
  }
}
