import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { scheduleCandidateInterview, submitInterviewFeedbackRecord } from "@/server/hrms/hrms-recruitment.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const created = await scheduleCandidateInterview(id, body);
    return successResponse(created, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const interviewId = new URL(request.url).searchParams.get("interviewId");
    if (!interviewId) {
      return errorResponse("INVALID_QUERY", "interviewId query parameter is required.", 400);
    }
    const body = await request.json();
    const feedback = await submitInterviewFeedbackRecord(interviewId, body);
    return successResponse(feedback, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
