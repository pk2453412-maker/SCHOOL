import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { listMarksSubmissionsAndCorrections } from "@/server/examinations/examinations-queries.service";
import { requestAndDecideMarksCorrection } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const data = await listMarksSubmissionsAndCorrections();
    return successResponse({ corrections: data.corrections });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const correction = await requestAndDecideMarksCorrection(await req.json());
    return successResponse({ correction }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
