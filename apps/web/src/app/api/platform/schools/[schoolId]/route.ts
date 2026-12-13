import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { respondPlatformError } from "@/server/platform/platform-api";
import { getPlatformSchoolDetail } from "@/server/platform/platform-reporting.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ schoolId: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);

  try {
    const { schoolId } = await params;
    const school = await getPlatformSchoolDetail(actor, schoolId);
    if (!school) return errorResponse("NOT_FOUND", "School not found.", 404);
    return successResponse(school);
  } catch (error) {
    return respondPlatformError(error);
  }
}
