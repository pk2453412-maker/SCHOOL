import { NextResponse, type NextRequest } from "next/server";
import {
  AccountSecurityError,
  AuthenticationError,
  ChallengeRequiredError,
  consumeLoginRateLimit,
  loginInputSchema,
  authenticateLogin,
  REFRESH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
  sendLocalEmailSecondFactor,
} from "@arclivo/auth";
import { getServerEnv } from "@arclivo/config/server-env";

export async function POST(request: NextRequest) {
  try {
    const parsed = loginInputSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid authentication details" }, { status: 400 });
    }
    const env = getServerEnv();
    const forwardAddress = request.headers.get("x-real-ip")
      ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const rateKey = `${forwardAddress ?? "unknown"}:${parsed.data.identifier.toLowerCase()}`;
    const limit = await consumeLoginRateLimit(
      env.REDIS_URL,
      rateKey,
      env.AUTH_LOGIN_RATE_LIMIT_MAX,
      env.AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS,
    );
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Invalid authentication details", retryAfterSeconds: limit.retryAfterSeconds },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }

    const result = await authenticateLogin(parsed.data, {
      ipAddress: forwardAddress ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    if (!result.session) {
      return NextResponse.json({ error: "Invalid authentication details" }, { status: 401 });
    }

    const response = NextResponse.json({
      authenticated: true,
      session: {
        schoolId: result.session.schoolId,
        membershipId: result.session.membershipId,
        branchId: result.session.branchId,
        authenticationLevel: result.session.authenticationLevel,
        accessToken: result.session.accessToken,
      },
    });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      result.session.rawSessionToken,
      sessionCookieOptions(
        Math.max(
          60,
          Math.floor((result.session.absoluteExpiresAt.getTime() - Date.now()) / 1000),
        ),
      ),
    );
    if (result.session.rawRefreshToken) {
      response.cookies.set(
        REFRESH_COOKIE_NAME,
        result.session.rawRefreshToken,
        sessionCookieOptions(
          Math.max(
            60,
            Math.floor((result.session.absoluteExpiresAt.getTime() - Date.now()) / 1000),
          ),
        ),
      );
    }
    return response;
  } catch (error) {
    if (error instanceof ChallengeRequiredError) {
      let emailCodeSent = false;
      try {
        emailCodeSent = await sendLocalEmailSecondFactor(error.challengeToken);
      } catch {
        emailCodeSent = false;
      }
      return NextResponse.json(
        { requiresTwoFactor: true, challengeToken: error.challengeToken, emailCodeSent },
        { status: 401 },
      );
    }
    if (error instanceof AuthenticationError || error instanceof AccountSecurityError) {
      return NextResponse.json({ error: "Invalid authentication details" }, { status: 401 });
    }
    return NextResponse.json({ error: "Authentication is unavailable" }, { status: 503 });
  }
}
