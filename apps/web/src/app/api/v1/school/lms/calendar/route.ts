import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listOrAddLearningCalendar } from "@/server/lms/lms-operations.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const calendarEntries = await listOrAddLearningCalendar();
    return successResponse({ calendarEntries });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const entry = await listOrAddLearningCalendar(body);
    return successResponse({ entry }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
