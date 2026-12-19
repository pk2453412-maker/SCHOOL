import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import {
  getExaminationDetail,
  updateExaminationStatus,
} from "@/server/examinations/exams-setup-schedule.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const patchSchema = z.object({
  status: z.enum([
    "DRAFT",
    "CONFIGURED",
    "SCHEDULED",
    "SCHEDULE_PUBLISHED",
    "IN_PROGRESS",
    "MARKS_ENTRY",
    "MARKS_REVIEW",
    "RESULT_CALCULATED",
    "RESULT_APPROVED",
    "RESULT_PUBLISHED",
    "COMPLETED",
    "CANCELLED",
    "ARCHIVED",
  ]),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const examination = await getExaminationDetail(id, req.nextUrl.searchParams.get("marksReview") === "1");
    return successResponse({ examination });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const parsed = patchSchema.parse(await req.json());
    const examination = await updateExaminationStatus(id, parsed.status);
    return successResponse({ examination });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
