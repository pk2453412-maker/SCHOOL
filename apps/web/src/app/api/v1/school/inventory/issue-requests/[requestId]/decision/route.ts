import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { decideInventoryIssueRequest } from "@/server/operations/inventory.service";

export async function PATCH(request: Request, { params }: { params: Promise<{ requestId: string }> }) {
  try { return successResponse({ request: await decideInventoryIssueRequest((await params).requestId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
