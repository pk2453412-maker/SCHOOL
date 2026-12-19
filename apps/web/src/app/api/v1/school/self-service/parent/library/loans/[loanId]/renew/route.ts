import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { renewVerifiedGuardianLibraryLoan } from "@/server/workspace/parent-portal.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ loanId: string }> },
) {
  try {
    const { loanId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as { studentId?: string };
    const studentId = body.studentId ?? request.nextUrl.searchParams.get("studentId") ?? "";
    return successResponse(await renewVerifiedGuardianLibraryLoan(studentId, loanId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
