import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTeacherCalendarOverview } from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getTeacherCalendarOverview(request.nextUrl.searchParams.get("month")),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
