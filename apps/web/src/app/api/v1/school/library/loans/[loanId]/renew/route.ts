import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { renewLibraryLoan } from "@/server/library/library.service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ loanId: string }> },
) {
  try {
    const { loanId } = await context.params;
    return successResponse({ loan: await renewLibraryLoan(loanId) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
