import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { listOwnEmployeePortalDocuments } from "@/server/hrms/employee-self-service-documents.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return successResponse(await listOwnEmployeePortalDocuments());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
