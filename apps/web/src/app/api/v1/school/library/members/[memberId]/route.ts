import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getLibraryMemberDetail } from "@/server/library/library-phase2.service";

export async function GET(_request: NextRequest, context: { params: Promise<{ memberId: string }> }) {
  try {
    const { memberId } = await context.params;
    return successResponse(await getLibraryMemberDetail(memberId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
