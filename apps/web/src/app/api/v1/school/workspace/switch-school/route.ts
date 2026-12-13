import { NextResponse, type NextRequest } from "next/server";
import {
  switchActiveSchoolWorkspace,
  switchActiveSchoolWorkspaceBySessionId,
} from "@arclivo/auth";
import { z } from "zod";
import { errorResponse } from "@/server/api-response";
import { getVerifiedSchoolActorWithSession } from "@/server/authorization-context";
import { invalidateDashboardCacheForSchool } from "@/server/dashboard/dashboard.service";
import { attachRotatedSessionCookies } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

const switchSchoolSchema = z.object({ schoolId: z.uuid() }).strict();

export async function POST(request: NextRequest) {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

  const parsed = switchSchoolSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errorResponse("INVALID_INPUT", "Invalid school identifier.", 400);
  }

  const nextSession = verified.rawSessionToken
    ? await switchActiveSchoolWorkspace(verified.rawSessionToken, parsed.data.schoolId)
    : await switchActiveSchoolWorkspaceBySessionId(
        verified.session.sessionId,
        parsed.data.schoolId,
      );
  if (!nextSession) {
    return errorResponse(
      "FORBIDDEN",
      "You do not have an active membership in the requested school or the school is inactive.",
      403,
    );
  }

  await invalidateDashboardCacheForSchool(parsed.data.schoolId);

  const response = NextResponse.json({
    data: {
      switched: true,
      schoolId: nextSession.schoolId,
      membershipId: nextSession.membershipId,
      branchId: nextSession.branchId,
      ...(verified.authMode === "BEARER"
        ? {
            accessToken: nextSession.accessToken,
            refreshToken: nextSession.rawRefreshToken,
            expiresAt: nextSession.expiresAt.toISOString(),
            absoluteExpiresAt: nextSession.absoluteExpiresAt.toISOString(),
          }
        : {}),
    },
    error: null,
  });
  if (verified.authMode === "COOKIE") {
    attachRotatedSessionCookies(response, nextSession);
  }
  return response;
}
