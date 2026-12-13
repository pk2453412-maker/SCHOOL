import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { executeEmployeeTransferOrPromotion } from "@/server/hrms/hrms-lifecycle-comp.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const result = await executeEmployeeTransferOrPromotion(id, body);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
