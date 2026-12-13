import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { cancelLibraryReservation } from "@/server/library/library.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ reservationId: string }> },
) {
  try {
    const { reservationId } = await context.params;
    return successResponse(await cancelLibraryReservation(reservationId, await request.json()));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
