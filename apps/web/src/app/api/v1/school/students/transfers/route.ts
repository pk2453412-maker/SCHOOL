import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listSchoolStudentTransfers } from "@/server/students/student-core.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    const rawLimit = Number(new URL(request.url).searchParams.get("limit") ?? "50");
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 100) : 50;
    const transfers = await listSchoolStudentTransfers(limit);
    return successResponse({ transfers });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
