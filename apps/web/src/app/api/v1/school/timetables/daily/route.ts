import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  createTimetableOverrideAndSubstitute,
  getDailyTimetableSchedule,
} from "@/server/academics/academics-timetable.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const dateIso = sp.get("date") ?? new Date().toISOString().slice(0, 10);
    return successResponse(
      await getDailyTimetableSchedule({
        dateIso,
        branchId: sp.get("branchId") || undefined,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse(await createTimetableOverrideAndSubstitute(await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
