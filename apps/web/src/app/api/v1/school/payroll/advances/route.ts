import { NextRequest } from "next/server";
import { salaryAdvanceCreateSchema } from "@arclivo/payroll/schemas";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { createOrDisburseSalaryAdvance } from "@/server/payroll/payroll.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

const advReqSchema = salaryAdvanceCreateSchema.extend({
  approveAndDisburse: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = advReqSchema.parse(await req.json());
    const advance = await createOrDisburseSalaryAdvance(body);
    return successResponse({ advance }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
