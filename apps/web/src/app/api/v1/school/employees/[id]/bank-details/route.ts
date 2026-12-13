import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { getMaskedEmployeeBankDetails, upsertEmployeeBankDetails } from "@/server/hrms/hrms-lifecycle-comp.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const revealFull = new URL(request.url).searchParams.get("reveal") === "1";
    const result = await getMaskedEmployeeBankDetails(id, revealFull);
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const result = await upsertEmployeeBankDetails(id, body);
    return successResponse(result, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
