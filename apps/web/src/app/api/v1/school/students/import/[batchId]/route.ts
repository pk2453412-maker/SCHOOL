import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  executeStudentImportBatch,
  getStudentImportBatchStatus,
} from "@/server/students/student-import-export-reports.service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ batchId: string }> },
) {
  try {
    const { batchId } = await context.params;
    const status = await getStudentImportBatchStatus(batchId);
    return successResponse(status);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ batchId: string }> },
) {
  try {
    const { batchId } = await context.params;
    const body = (await request.json().catch(() => ({}))) as { retryFailedOnly?: boolean };
    const result = await executeStudentImportBatch(batchId, {
      retryFailedOnly: Boolean(body.retryFailedOnly),
    });
    return successResponse(result);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
