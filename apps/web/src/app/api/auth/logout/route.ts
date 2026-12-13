import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  getAuthSessionFromRawToken,
  REFRESH_COOKIE_NAME,
  revokeAuthSessionByRawToken,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@arclivo/auth";

export async function POST() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const session = await getAuthSessionFromRawToken(rawToken);
    if (session) {
      await revokeAuthSessionByRawToken(rawToken);
    }
  }
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(SESSION_COOKIE_NAME, "", sessionCookieOptions(0));
  response.cookies.set(REFRESH_COOKIE_NAME, "", sessionCookieOptions(0));
  return response;
}
