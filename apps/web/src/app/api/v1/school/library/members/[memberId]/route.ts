import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { updateLibraryMember } from "@/server/library/library.service";
import { getLibraryMemberDetail } from "@/server/library/library-phase2.service";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ memberId: string }> },
) {
  try {
    const { memberId } = await context.params;
    return successResponse(await getLibraryMemberDetail(memberId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ memberId: string }> },
) {
  try {
    const { memberId } = await context.params;
    return successResponse({ member: await updateLibraryMember(memberId, await request.json()) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
