import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { recordTransportOperationalExpense } from "@/server/operations/transport.service";

export async function POST(request: NextRequest) {
  try {
    return successResponse(
      { expense: await recordTransportOperationalExpense(await request.json()) },
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
