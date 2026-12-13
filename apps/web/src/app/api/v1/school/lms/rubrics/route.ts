import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listAndCreateRubric } from "@/server/lms/lms-assignments-quizzes.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const rubrics = await listAndCreateRubric();
    return successResponse({ rubrics });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rubric = await listAndCreateRubric(body);
    return successResponse({ rubric }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
