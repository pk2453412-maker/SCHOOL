import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  cancelTimetableGenerationJob,
  runTimetableGenerationJob,
} from "@/server/academics/academics-timetable.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ timetableId: string }> }) {
  try {
    const { timetableId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    return successResponse(await runTimetableGenerationJob({ ...body, timetableId }), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const jobId = new URL(request.url).searchParams.get("jobId") ?? "";
    return successResponse(await cancelTimetableGenerationJob(jobId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
