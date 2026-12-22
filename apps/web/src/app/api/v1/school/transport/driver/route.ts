import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getDriverTransportWorkspace } from "@/server/operations/transport.service";

export async function GET() {
  try {
    const response = successResponse(await getDriverTransportWorkspace());
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
