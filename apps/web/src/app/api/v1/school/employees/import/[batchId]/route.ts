import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { processEmployeeImportBatch } from "@/server/hrms/hrms-org.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ batchId: string }> }) {
  try {
    const { batchId } = await context.params;
    const retryFailed = new URL(request.url).searchParams.get("retry") === "1";
    const result = await processEmployeeImportBatch(batchId, retryFailed);
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
