import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  createAcademicCalendarItem,
  listAcademicCalendar,
} from "@/server/academics/academics-faculty-calendar.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    return successResponse(
      await listAcademicCalendar({
        branchId: sp.get("branchId") || undefined,
        academicSessionId: sp.get("academicSessionId") || undefined,
        includeInternal: sp.get("includeInternal") !== "false",
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    return successResponse(await createAcademicCalendarItem(await request.json()), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
