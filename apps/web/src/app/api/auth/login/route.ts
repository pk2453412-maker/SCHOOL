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

function getChallengeToken(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;

  const candidate = error as { name?: unknown; challengeToken?: unknown };
  const recognizedError =
    error instanceof ChallengeRequiredError || candidate.name === "ChallengeRequiredError";
  return recognizedError && typeof candidate.challengeToken === "string"
    ? candidate.challengeToken
    : null;
}

export async function POST(request: NextRequest) {
  let stage = "parse";
  try {
    const parsed = loginInputSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid authentication details" }, { status: 400 });
    }
    stage = "environment";
    const env = getServerEnv();
    const forwardAddress = request.headers.get("x-real-ip")
      ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const rateKey = `${forwardAddress ?? "unknown"}:${parsed.data.identifier.toLowerCase()}`;
    stage = "rate-limit";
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

    stage = "authenticate";
    const result = await authenticateLogin(parsed.data, {
      ipAddress: forwardAddress ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    });
    if (!result.session) {
      return NextResponse.json({ error: "Invalid authentication details" }, { status: 401 });
    }

    stage = "create-response";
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
    const challengeToken = getChallengeToken(error);
    if (challengeToken) {
      let emailCodeSent = false;
      try {
        emailCodeSent = await sendLocalEmailSecondFactor(challengeToken);
      } catch {
        emailCodeSent = false;
      }
      return NextResponse.json(
        { requiresTwoFactor: true, challengeToken, emailCodeSent },
        { status: 401 },
      );
    }
    const errorName =
      error && typeof error === "object" && "name" in error
        ? String((error as { name?: unknown }).name)
        : "";
    if (
      error instanceof AuthenticationError ||
      error instanceof AccountSecurityError ||
      errorName === "AuthenticationError" ||
      errorName === "AccountSecurityError"
    ) {
      return NextResponse.json({ error: "Invalid authentication details" }, { status: 401 });
    }
    if (process.env.NODE_ENV === "development") {
      const code = error && typeof error === "object" && "code" in error
        ? String((error as { code?: unknown }).code)
        : undefined;
      console.error("Unexpected login service failure", {
        stage,
        name: error instanceof Error ? error.name : typeof error,
        code,
      });
    }
    return NextResponse.json({ error: "Authentication is unavailable" }, { status: 503 });
  }
}
