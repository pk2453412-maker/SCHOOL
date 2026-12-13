import { NextResponse, type NextRequest } from "next/server";
import {
  switchActiveSchoolBranch,
  switchActiveSchoolBranchBySessionId,
} from "@arclivo/auth";
import { z } from "zod";
import { errorResponse } from "@/server/api-response";
import { getVerifiedSchoolActorWithSession } from "@/server/authorization-context";
import { invalidateDashboardCacheForSchool } from "@/server/dashboard/dashboard.service";
import { attachRotatedSessionCookies, handleSchoolApiError } from "@/server/school/api-route-helper";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

const switchBranchSchema = z.object({ branchId: z.uuid().nullable() }).strict();

export async function POST(request: NextRequest) {
  const verified = await getVerifiedSchoolActorWithSession();
  if (!verified) {
    return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  }

  const parsed = switchBranchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errorResponse("INVALID_INPUT", "Invalid branch selection.", 400);
  }

  try {
    const currentWs = await resolveSchoolWorkspaceContext({
      actor: verified.actor,
      rawSessionToken: verified.rawSessionToken,
    });
    if (currentWs.status !== "READY") {
      return errorResponse(currentWs.status, currentWs.message, 403);
    }

    const perms = new Set(currentWs.context.permissions);
    if (!perms.has("school.workspace.switch_branch")) {
      return errorResponse("FORBIDDEN", "Switching branches is not permitted for your role.", 403);
    }

    if (parsed.data.branchId === null && !currentWs.canViewAllBranches) {
      return errorResponse(
        "FORBIDDEN",
        "All-branches mode requires school-wide or multi-branch authorization.",
        403,
      );
    }

    if (
      parsed.data.branchId !== null &&
      !currentWs.authorizedBranches.some((b) => b.id === parsed.data.branchId)
    ) {
      return errorResponse("FORBIDDEN", "Target branch is not authorized for your membership.", 403);
    }

    const result = verified.rawSessionToken
      ? await switchActiveSchoolBranch(verified.rawSessionToken, parsed.data.branchId)
      : await switchActiveSchoolBranchBySessionId(
          verified.session.sessionId,
          parsed.data.branchId,
        );
    if (!result) {
      return errorResponse("FORBIDDEN", "Unable to switch branch scope.", 403);
    }

    await invalidateDashboardCacheForSchool(currentWs.context.schoolId);

    const response = NextResponse.json({
      data: {
        switched: true,
        branchId: result.branchId,
        mode: result.branchId ? "SINGLE_BRANCH" : "ALL_AUTHORIZED",
        ...(verified.authMode === "BEARER"
          ? {
              accessToken: result.session.accessToken,
              refreshToken: result.session.rawRefreshToken,
              expiresAt: result.session.expiresAt.toISOString(),
              absoluteExpiresAt: result.session.absoluteExpiresAt.toISOString(),
            }
          : {}),
      },
      error: null,
    });
    if (verified.authMode === "COOKIE") {
      attachRotatedSessionCookies(response, result.session);
    }
    return response;
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
