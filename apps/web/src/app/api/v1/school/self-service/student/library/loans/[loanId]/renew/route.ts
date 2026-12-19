import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { renewOwnStudentLibraryLoan } from "@/server/workspace/student-portal.service";

export const dynamic = "force-dynamic";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ loanId: string }> },
) {
  try {
    const { loanId } = await context.params;
    const loan = await renewOwnStudentLibraryLoan(loanId);
    return successResponse({ loan });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
