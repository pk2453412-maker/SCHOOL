import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { postInventoryIssueLine } from "@/server/operations/inventory.service";

export async function POST(request: Request, { params }: { params: Promise<{ requestId: string; lineId: string }> }) {
  try { const { requestId, lineId } = await params; return successResponse({ movement: await postInventoryIssueLine(requestId, lineId, await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
