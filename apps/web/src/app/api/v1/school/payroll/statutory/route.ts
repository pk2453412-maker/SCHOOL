import { NextRequest } from "next/server";
import { statutoryRuleConfigureSchema } from "@arclivo/payroll/schemas";
import { successResponse } from "@/server/api-response";
import { configureStatutoryRuleVersion } from "@/server/payroll/payroll.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function POST(req: NextRequest) {
  try {
    const body = statutoryRuleConfigureSchema.parse(await req.json());
    const rule = await configureStatutoryRuleVersion(body);
    return successResponse({ rule }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
