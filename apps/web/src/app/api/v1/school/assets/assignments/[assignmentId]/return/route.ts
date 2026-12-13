import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { returnSchoolAsset } from "@/server/operations/assets.service";
export async function POST(_request: Request, { params }: { params: Promise<{ assignmentId: string }> }) {
  try { return successResponse({ assignment: await returnSchoolAsset((await params).assignmentId) }); }
  catch (error) { return handleSchoolApiError(error); }
}
