import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { transitionMarksSubmissionStatus } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const submitBodySchema = z.object({
  submissionId: z.string().uuid(),
  targetStatus: z.enum(["SUBMITTED", "UNDER_REVIEW", "CHANGES_REQUESTED", "APPROVED", "LOCKED", "REOPENED"]),
  reviewNotes: z.string().trim().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const parsed = submitBodySchema.parse(await req.json());
    const submission = await transitionMarksSubmissionStatus({ ...parsed, examinationId: id });
    return successResponse({ submission });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
