import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  getAuthSessionFromRawToken,
  REFRESH_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
  switchActiveBranch,
} from "@arclivo/auth";
import { z } from "zod";

const branchInputSchema = z.object({ branchId: z.uuid() }).strict();

export async function POST(request: NextRequest) {
  const parsed = branchInputSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid branch selection" }, { status: 400 });
  }
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const current = await getAuthSessionFromRawToken(rawToken);
  if (!current || !current.schoolId) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const session = await switchActiveBranch(rawToken, parsed.data.branchId);
  if (!session) {
    return NextResponse.json({ error: "The branch is not assigned to this membership" }, { status: 403 });
  }
  const response = NextResponse.json({
    authenticated: true,
    branchId: (await getAuthSessionFromRawToken(session.rawSessionToken))?.branchId ?? null,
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
