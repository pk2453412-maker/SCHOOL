import { NextRequest } from "next/server";
import { expenseCreateSchema } from "@arclivo/finance/schemas";
import { successResponse } from "@/server/api-response";
import { createExpenseRecord, listExpensesAndIncome } from "@/server/finance/accounting.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET() {
  try {
    const data = await listExpensesAndIncome();
    return successResponse(data);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const parsed = expenseCreateSchema.parse(await req.json());
    const expense = await createExpenseRecord(parsed);
    return successResponse({ expense }, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
