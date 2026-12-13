import { type NextRequest } from "next/server";
import {
  AccountSecurityError,
  AuthenticationError,
  authenticateLogin,
  ChallengeRequiredError,
  consumeLoginRateLimit,
  loginInputSchema,
} from "@arclivo/auth";
import { getServerEnv } from "@arclivo/config/server-env";
import { errorResponse, successResponse } from "@/server/api-response";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginInputSchema.safeParse(body);
    if (!parsed.success || parsed.data.deviceType === "WEB") {
      return errorResponse(
        "INVALID_CREDENTIALS",
        "Enter valid school login details and mobile device metadata.",
        400,
      );
    }
    if (parsed.data.context !== "school") {
      return errorResponse(
        "UNSUPPORTED_CONTEXT",
        "Platform administration requires the secure web console.",
        403,
      );
    }

    const env = getServerEnv();
    const forwardAddress =
      request.headers.get("x-real-ip") ??
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const rateKey = `mobile:${forwardAddress ?? "unknown"}:${parsed.data.identifier.toLowerCase()}`;
    const limit = await consumeLoginRateLimit(
      env.REDIS_URL,
      rateKey,
      env.AUTH_LOGIN_RATE_LIMIT_MAX,
      env.AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS,
    );
    if (!limit.allowed) {
      return errorResponse("RATE_LIMITED", "Too many sign-in attempts. Please wait and try again.", 429);
    }

    const result = await authenticateLogin(parsed.data, {
      ipAddress: forwardAddress ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    if (!result.session || !result.session.accessToken || !result.session.rawRefreshToken) {
      return errorResponse("AUTHENTICATION_FAILED", "Invalid authentication details.", 401);
    }

    return successResponse({
      authenticated: true,
      requiresTwoFactor: false,
      tokens: {
        accessToken: result.session.accessToken,
        refreshToken: result.session.rawRefreshToken,
        expiresAt: result.session.expiresAt.toISOString(),
        absoluteExpiresAt: result.session.absoluteExpiresAt.toISOString(),
      },
      session: {
        sessionId: result.session.sessionId,
        userId: result.session.userId,
        schoolId: result.session.schoolId,
        membershipId: result.session.membershipId,
        branchId: result.session.branchId,
        authenticationLevel: result.session.authenticationLevel,
      },
    });
  } catch (error) {
    if (error instanceof ChallengeRequiredError) {
      return successResponse(
        {
          authenticated: false,
          requiresTwoFactor: true,
          challengeToken: error.challengeToken,
        },
        200,
      );
    }
    if (error instanceof AuthenticationError || error instanceof AccountSecurityError) {
      return errorResponse("AUTHENTICATION_FAILED", "Invalid authentication details.", 401);
    }
    return errorResponse("AUTH_UNAVAILABLE", "Mobile authentication is temporarily unavailable.", 503);
  }
}
