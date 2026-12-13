import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { requestAndDecideMarksCorrection } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const correction = await requestAndDecideMarksCorrection(await req.json(), id);
    return successResponse({ correction });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
