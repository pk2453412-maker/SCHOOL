import { authorizePlatformPermission } from "@arclivo/permissions/server";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import {
  changePasswordWithReauthentication,
  getAuthSessionFromRawToken,
  SESSION_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  sessionCookieOptions,
} from "@arclivo/auth";
import { z } from "zod";

const passwordInputSchema = z.object({
  currentPassword: z.string().min(8).max(1024),
  newPassword: z.string().min(12).max(1024),
}).strict();

export async function POST(request: NextRequest) {
  const parsed = passwordInputSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid password input" }, { status: 400 });
  }
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const session = await getAuthSessionFromRawToken(rawToken);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const companyActor = session.platformMembershipId && !session.schoolId && !session.membershipId
    ? { userId: session.userId, platformMembershipId: session.platformMembershipId, twoFactorVerifiedAt: session.twoFactorVerifiedAt }
    : null;
  const companyReauthenticated = companyActor && session.authenticationLevel === "TWO_FACTOR"
    && (await authorizePlatformPermission({ actor: companyActor, permission: "platform.schools.view" })).allowed;
  if (session.authenticationLevel !== "REAUTHENTICATED" && !companyReauthenticated) {
    return NextResponse.json({ error: "Fresh reauthentication is required" }, { status: 403 });
  }
  try {
    await changePasswordWithReauthentication({
      userId: session.userId,
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
      reauthenticatedWithFreshSession: true,
    });
  } catch {
    return NextResponse.json({ error: "Invalid password input" }, { status: 400 });
  }
  const response = NextResponse.json({ updated: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", sessionCookieOptions(0));
  response.cookies.set(REFRESH_COOKIE_NAME, "", sessionCookieOptions(0));
  return response;
}
