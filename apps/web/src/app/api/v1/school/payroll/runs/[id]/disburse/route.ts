import { NextRequest } from "next/server";
import { payrollDisbursementCreateSchema } from "@arclivo/payroll/schemas";
import { successResponse } from "@/server/api-response";
import { recordSalaryDisbursement } from "@/server/payroll/payroll.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const raw = (await req.json()) as Record<string, unknown>;
    const parsed = payrollDisbursementCreateSchema.parse({ ...raw, runId: id });
    const result = await recordSalaryDisbursement(parsed);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
