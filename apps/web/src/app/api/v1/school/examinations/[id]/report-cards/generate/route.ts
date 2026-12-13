import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { generateReportCardsForExamination } from "@/server/examinations/report-cards.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const generated = await generateReportCardsForExamination({
      examinationId: id,
      templateId: typeof body?.templateId === "string" ? body.templateId : undefined,
      templateKey: typeof body?.templateKey === "string" ? body.templateKey : undefined,
      studentIds: Array.isArray(body?.studentIds) ? body.studentIds : undefined,
      changeReason: typeof body?.changeReason === "string" ? body.changeReason : undefined,
    });
    return successResponse(generated, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
