import { NextRequest } from "next/server";
import { chartOfAccountCreateSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import { createChartOfAccount, listChartOfAccounts } from "@/server/finance/accounting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const accounts = await listChartOfAccounts();
    return successResponse({ accounts });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = chartOfAccountCreateSchema.parse(await req.json());
    const account = await createChartOfAccount(body);
    return successResponse({ account }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
