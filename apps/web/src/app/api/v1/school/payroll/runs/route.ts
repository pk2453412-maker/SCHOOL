import { NextRequest } from "next/server";
import { payrollRunCreateSchema } from "@arclivo/payroll/schemas";
import { successResponse } from "@/server/api-response";
import {
  createAndCalculatePayrollRun,
  listPayrollPeriodsAndRuns,
} from "@/server/payroll/payroll.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const data = await listPayrollPeriodsAndRuns();
    return successResponse({ currency: data.currency, runs: data.runs });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = payrollRunCreateSchema.parse(await req.json());
    const result = await createAndCalculatePayrollRun(parsed);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
