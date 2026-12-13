import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listAndSaveExamAttendance } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const records = await listAndSaveExamAttendance(id);
    return successResponse({ records });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const records = await listAndSaveExamAttendance(id, await req.json());
    return successResponse({ records }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
