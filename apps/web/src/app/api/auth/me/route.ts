import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAuthSessionFromRawToken, SESSION_COOKIE_NAME } from "@arclivo/auth";

export async function GET() {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  const session = await getAuthSessionFromRawToken(rawToken);
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    session: {
      userId: session.userId,
      schoolId: session.schoolId,
      membershipId: session.membershipId,
      branchId: session.branchId,
      authenticationLevel: session.authenticationLevel,
    },
  });
}
