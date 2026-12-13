import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getSchoolActivityTimeline } from "@/server/school/school-erp.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const { searchParams } = new URL(request.url);
    const data = await getSchoolActivityTimeline({
      actor,
      page: Number(searchParams.get("page") ?? 0),
      pageSize: Number(searchParams.get("pageSize") ?? 20),
    });
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
