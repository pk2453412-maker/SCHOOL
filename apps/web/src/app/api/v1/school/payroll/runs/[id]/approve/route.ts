import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { approveOrReviewPayrollRun } from "@/server/payroll/payroll.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const approveSchema = z.object({
  action: z.enum(["REVIEW", "APPROVE"]).default("APPROVE"),
  reason: z.string().trim().max(400).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = approveSchema.parse(await req.json().catch(() => ({})));
    const run = await approveOrReviewPayrollRun(id, body.action, body.reason);
    return successResponse({ run });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
