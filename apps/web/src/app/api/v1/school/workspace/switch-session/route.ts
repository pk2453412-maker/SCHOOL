import { type NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { invalidateDashboardCacheForSchool } from "@/server/dashboard/dashboard.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { switchSchoolSessionPreference } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

const switchSessionSchema = z.object({ academicSessionId: z.uuid() }).strict();

export async function POST(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

  const parsed = switchSessionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errorResponse("INVALID_INPUT", "Invalid academic session identifier.", 400);
  }

  try {
    const session = await switchSchoolSessionPreference(actor, parsed.data.academicSessionId);
    if (actor.schoolId) {
      await invalidateDashboardCacheForSchool(actor.schoolId);
    }
    return successResponse(session);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
