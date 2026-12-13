import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createGradingScale, listGradingScales } from "@/server/examinations/exams-setup-schedule.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const gradingScales = await listGradingScales();
    return successResponse({ gradingScales });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const gradingScale = await createGradingScale(await req.json());
    return successResponse({ gradingScale }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
