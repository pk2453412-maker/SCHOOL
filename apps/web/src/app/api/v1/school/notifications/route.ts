import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listSchoolNotifications } from "@/server/school/school-erp.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const { searchParams } = new URL(request.url);
    const result = await listSchoolNotifications(actor, {
      unreadOnly: searchParams.get("unreadOnly") === "true",
      category: searchParams.get("category") ?? undefined,
      page: searchParams.get("page") ?? 0,
      pageSize: searchParams.get("pageSize") ?? 20,
    });
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
