import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  getTimetableDetail,
  saveTimetableVersionEntries,
} from "@/server/academics/academics-timetable.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ timetableId: string }> }) {
  try {
    const { timetableId } = await context.params;
    return successResponse(await getTimetableDetail(timetableId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PUT(request: NextRequest, context: { params: Promise<{ timetableId: string }> }) {
  try {
    const { timetableId } = await context.params;
    return successResponse(await saveTimetableVersionEntries(timetableId, await request.json()));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
