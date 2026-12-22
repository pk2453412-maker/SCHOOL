import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { updateTransportComplaint } from "@/server/operations/transport-ops-extended.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ complaintId: string }> },
) {
  try {
    const { complaintId } = await context.params;
    return successResponse({
      complaint: await updateTransportComplaint(complaintId, await request.json()),
    });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
