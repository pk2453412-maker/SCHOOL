import { NextRequest } from "next/server";
import { payrollRunCreateSchema } from "@arclivo/payroll/schemas";
import { successResponse } from "@/server/api-response";
import { createAndCalculatePayrollRun } from "@/server/payroll/payroll.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const parsed = payrollRunCreateSchema.parse(await req.json());
    const result = await createAndCalculatePayrollRun(parsed);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
