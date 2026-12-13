import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { createExaminationType, listExaminationTypes } from "@/server/examinations/exams-setup-schedule.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const types = await listExaminationTypes();
    return successResponse({ types });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const type = await createExaminationType(await req.json());
    return successResponse({ type }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
