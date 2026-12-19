import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getOwnStudentWeeklyTimetable } from "@/server/workspace/student-portal.service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse({
      timetable: await getOwnStudentWeeklyTimetable(
        request.nextUrl.searchParams.get("date") ?? undefined,
      ),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
