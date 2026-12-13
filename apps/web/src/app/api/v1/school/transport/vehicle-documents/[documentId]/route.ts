import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { verifyTransportVehicleDocument } from "@/server/operations/transport.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ documentId: string }> },
) {
  try {
    const { documentId } = await context.params;
    return successResponse({
      document: await verifyTransportVehicleDocument(documentId, await request.json()),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
