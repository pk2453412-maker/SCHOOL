import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getTeacherModeratedMessagesInbox } from "@/server/workspace/teacher-portal.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await getTeacherModeratedMessagesInbox());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
