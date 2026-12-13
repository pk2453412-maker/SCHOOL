import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import {
  getBudgetsAndVariance,
  getCashbookAndBankbook,
  getTrialBalanceAndStatements,
} from "@/server/finance/accounting.service";
import { getOutstandingFeesAndAging } from "@/server/finance/fees.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const branchId = sp.get("branchId");
    const financialYearId = sp.get("financialYearId") ?? undefined;
    const [statements, cashAndBank, aging, budgets] = await Promise.all([
      getTrialBalanceAndStatements({ financialYearId, branchId }),
      getCashbookAndBankbook({ branchId }),
      getOutstandingFeesAndAging({ branchId }),
      getBudgetsAndVariance(financialYearId),
    ]);
    return successResponse({
      statements,
      cashAndBank,
      receivablesAging: aging,
      budgets,
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
