import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listAndCreateQuestionBanks } from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const questionBanks = await listAndCreateQuestionBanks();
    return successResponse({ questionBanks });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const questionBank = await listAndCreateQuestionBanks(body);
    return successResponse({ questionBank }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
