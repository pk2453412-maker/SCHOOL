import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { publishOrTrackLesson } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const result = await publishOrTrackLesson(id, body);
    return successResponse({ result });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
