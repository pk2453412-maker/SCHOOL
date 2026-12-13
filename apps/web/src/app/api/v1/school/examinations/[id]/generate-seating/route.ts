import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { generateExaminationSeatingPlan } from "@/server/examinations/exams-setup-schedule.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const seating = await generateExaminationSeatingPlan(id, {
      interleaveClasses: Boolean(body?.interleaveClasses),
      confirmSeating: Boolean(body?.confirmSeating),
      savePdf: Boolean(body?.savePdf),
    });
    return successResponse(seating, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
