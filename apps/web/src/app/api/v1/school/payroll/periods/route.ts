import { NextRequest } from "next/server";
import { payrollPeriodCreateSchema } from "@arclivo/payroll/schemas";
import { successResponse } from "@/server/api-response";
import { createPayrollPeriod, listPayrollPeriodsAndRuns } from "@/server/payroll/payroll.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const data = await listPayrollPeriodsAndRuns();
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = payrollPeriodCreateSchema.parse(await req.json());
    const period = await createPayrollPeriod(parsed);
    return successResponse({ period }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
