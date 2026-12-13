import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getOwnStudentTimetable } from "@/server/academics/academics-timetable.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    return successResponse({
      timetable: await getOwnStudentTimetable(
        request.nextUrl.searchParams.get("date") ?? undefined,
      ),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
