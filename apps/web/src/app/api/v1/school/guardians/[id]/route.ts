import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getGuardianDetail } from "@/server/students/guardian-account.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const detail = await getGuardianDetail(id);
    return successResponse(detail);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
