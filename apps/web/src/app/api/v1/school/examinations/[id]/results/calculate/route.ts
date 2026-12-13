import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { runExaminationResultCalculation } from "@/server/examinations/marks-results.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const result = await runExaminationResultCalculation(id, {
      idempotencyKey: typeof body?.idempotencyKey === "string" ? body.idempotencyKey : undefined,
      allowUnapprovedSubmissions: Boolean(body?.allowUnapprovedSubmissions),
    });
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
