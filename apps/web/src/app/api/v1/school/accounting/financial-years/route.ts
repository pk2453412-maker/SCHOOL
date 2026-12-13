import { NextRequest } from "next/server";
import { z } from "zod";
import { accountingPeriodActionSchema, financialYearCreateSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import {
  createFinancialYear,
  listFinancialYearsAndPeriods,
  updateAccountingPeriodStatus,
} from "@/server/finance/accounting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const data = await listFinancialYearsAndPeriods();
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = financialYearCreateSchema.parse(await req.json());
    const fy = await createFinancialYear(body);
    return successResponse({ financialYear: fy }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

const periodPatchSchema = accountingPeriodActionSchema.extend({
  periodId: z.string().uuid(),
});

export async function PATCH(req: NextRequest) {
  try {
    const body = periodPatchSchema.parse(await req.json());
    const updated = await updateAccountingPeriodStatus(body.periodId, body);
    return successResponse({ period: updated });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
