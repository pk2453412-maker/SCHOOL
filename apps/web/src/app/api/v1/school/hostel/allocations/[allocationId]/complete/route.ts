import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { completeHostelAllocation } from "@/server/operations/hostel.service";

export async function POST(_request: Request, context: { params: Promise<{ allocationId: string }> }) {
  try { const { allocationId } = await context.params; return successResponse({ allocation: await completeHostelAllocation(allocationId) }); }
  catch (error) { return handleSchoolApiError(error); }
}
