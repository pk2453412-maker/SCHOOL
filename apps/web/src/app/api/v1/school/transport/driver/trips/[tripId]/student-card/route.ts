
import type { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { resolveDriverStudentCard } from "@/server/operations/driver-workflow.service";

export async function POST(request: NextRequest, { params }: { params: Promise<{ tripId: string }> }) {
  try {
    const { tripId } = await params;
    const response = successResponse(await resolveDriverStudentCard(tripId, await request.json()));
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
