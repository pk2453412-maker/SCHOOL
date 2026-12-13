import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { recordSyllabusProgress } from "@/server/lms/lms-content.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const progress = await recordSyllabusProgress(body);
    return successResponse({ progress });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
