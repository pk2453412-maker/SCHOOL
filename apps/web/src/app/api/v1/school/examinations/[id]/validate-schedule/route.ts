import { NextRequest } from "next/server";
import { validateExamScheduleEntries } from "@arclivo/examinations";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { runExaminationsTransaction } from "@/server/examinations/examinations-auth";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const validateInputSchema = z.object({
  examStartDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  examEndDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  entries: z.array(
    z.object({
      examinationSubjectId: z.string().uuid(),
      academicClassId: z.string().uuid(),
      classSectionId: z.string().uuid().optional().nullable(),
      subjectId: z.string().uuid(),
      examinationRoomId: z.string().uuid().optional().nullable(),
      examDateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      startMinute: z.number().int(),
      endMinute: z.number().int(),
    }),
  ),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await context.params;
    const body = validateInputSchema.parse(await req.json());
    const result = await runExaminationsTransaction(
      ["school.exams.schedule", "examinations.view"],
      async () =>
        validateExamScheduleEntries({
          entries: body.entries,
          examStartDateIso: body.examStartDateIso,
          examEndDateIso: body.examEndDateIso,
        }),
      { requireFeatureKey: "examinations", allowSuspendedSchoolReadOnly: true },
    );
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
