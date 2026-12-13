import { successResponse } from "@/server/api-response";
import { getClassProfileDetail } from "@/server/academics/academics-structure.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ classId: string }> }) {
  try {
    const { classId } = await context.params;
    return successResponse(await getClassProfileDetail(classId));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
