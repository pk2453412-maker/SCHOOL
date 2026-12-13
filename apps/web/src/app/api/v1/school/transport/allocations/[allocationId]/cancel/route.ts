import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { cancelTransportAllocation } from "@/server/operations/transport.service";

export async function POST(request: NextRequest, context: { params: Promise<{ allocationId: string }> }) {
  try {
    const { allocationId } = await context.params;
    return successResponse({ allocation: await cancelTransportAllocation(allocationId, await request.json()) });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
