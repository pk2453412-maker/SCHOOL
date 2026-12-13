import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { claimLostFoundItem } from "@/server/operations/front-office.service";
export async function POST(request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  try { return successResponse({ item: await claimLostFoundItem((await params).itemId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
