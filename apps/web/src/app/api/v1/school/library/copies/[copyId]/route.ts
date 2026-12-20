import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getLibraryCopyDetail, updateLibraryCopy } from "@/server/library/library-phase2.service";

export async function GET(_request: NextRequest, context: { params: Promise<{ copyId: string }> }) {
  try {
    const { copyId } = await context.params;
    return successResponse({ copy: await getLibraryCopyDetail(copyId) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ copyId: string }> }) {
  try {
    const { copyId } = await context.params;
    return successResponse({ copy: await updateLibraryCopy(copyId, await request.json()) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
