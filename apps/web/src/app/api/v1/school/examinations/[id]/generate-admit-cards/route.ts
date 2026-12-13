import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  generateExaminationAdmitCards,
  generateExaminationEligibilityAndCandidates,
} from "@/server/examinations/exams-setup-schedule.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    if (body?.evaluateEligibilityFirst) {
      await generateExaminationEligibilityAndCandidates(id, { assignRollNumbers: true });
    }
    const admitCards = await generateExaminationAdmitCards(id);
    return successResponse(admitCards, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
