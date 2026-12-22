import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { recordTransportOperationalExpense } from "@/server/operations/transport.service";
import {
  createTransportExpenseExtended,
  listTransportExpensesExtended,
} from "@/server/operations/transport-ops-extended.service";

export async function GET() {
  try {
    return successResponse({ expenses: await listTransportExpensesExtended() });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const useExtended =
      body &&
      typeof body === "object" &&
      ("vendorName" in body || "category" in body || "forwardToFinance" in body || "invoiceNumber" in body);
    return successResponse(
      {
        expense: useExtended
          ? await createTransportExpenseExtended(body)
          : await recordTransportOperationalExpense(body),
      },
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
