import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTeacherScheduleOverview } from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse(
      await getTeacherScheduleOverview(request.nextUrl.searchParams.get("date")),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
