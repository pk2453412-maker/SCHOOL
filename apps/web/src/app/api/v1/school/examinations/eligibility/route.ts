import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { generateExaminationEligibilityAndCandidates } from "@/server/examinations/exams-setup-schedule.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const schema = z.object({
  examinationId: z.string().uuid(),
  assignRollNumbers: z.boolean().default(true),
  rollPrefix: z.string().trim().max(16).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = schema.parse(await req.json());
    const result = await generateExaminationEligibilityAndCandidates(body.examinationId, {
      assignRollNumbers: body.assignRollNumbers,
      rollPrefix: body.rollPrefix,
    });
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
