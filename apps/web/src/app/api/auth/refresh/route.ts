import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  REFRESH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  refreshAuthSession,
  sessionCookieOptions,
} from "@arclivo/auth";

export async function POST() {
  const cookieStore = await cookies();
  const rawRefreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
  if (!rawRefreshToken) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const session = await refreshAuthSession(rawRefreshToken);
  if (!session) {
    const response = NextResponse.json({ authenticated: false }, { status: 401 });
    response.cookies.set(SESSION_COOKIE_NAME, "", sessionCookieOptions(0));
    response.cookies.set(REFRESH_COOKIE_NAME, "", sessionCookieOptions(0));
    return response;
  }
  const response = NextResponse.json({
    authenticated: true,
    session: {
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
}
