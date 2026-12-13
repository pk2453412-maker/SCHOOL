import { NextResponse, type NextRequest } from "next/server";
import {
  AuthenticationError,
  REFRESH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
  verifyTotpChallenge,
} from "@arclivo/auth";

export async function POST(request: NextRequest) {
  try {
    const session = await verifyTotpChallenge(await request.json());
    const response = NextResponse.json({
      authenticated: true,
      session: {
        schoolId: session.schoolId,
        authenticationLevel: session.authenticationLevel,
        accessToken: session.accessToken,
      },
    });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      session.rawSessionToken,
      sessionCookieOptions(
        Math.max(60, Math.floor((session.absoluteExpiresAt.getTime() - Date.now()) / 1000)),
      ),
    );
    if (session.rawRefreshToken) {
      response.cookies.set(
        REFRESH_COOKIE_NAME,
        session.rawRefreshToken,
        sessionCookieOptions(
          Math.max(60, Math.floor((session.absoluteExpiresAt.getTime() - Date.now()) / 1000)),
        ),
      );
    }
    return response;
  } catch (error) {
    if (error instanceof AuthenticationError) {
      return NextResponse.json({ error: "Invalid authentication details" }, { status: 401 });
    }
    return NextResponse.json({ error: "Two-factor verification is unavailable" }, { status: 503 });
  }
}
