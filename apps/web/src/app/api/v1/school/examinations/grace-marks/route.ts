import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { applyGraceMarksModeration } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const marksEntry = await applyGraceMarksModeration(await req.json());
    return successResponse({ marksEntry });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
