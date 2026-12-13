import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { upsertStudentAssessmentRemark } from "@/server/examinations/report-cards.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const remark = await upsertStudentAssessmentRemark(await req.json());
    return successResponse({ remark }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
