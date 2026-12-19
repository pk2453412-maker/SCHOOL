import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getVerifiedGuardianHomeworkDetail } from "@/server/workspace/parent-portal.service";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const studentId = request.nextUrl.searchParams.get("studentId") ?? "";
    return successResponse(await getVerifiedGuardianHomeworkDetail(studentId, id));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
