import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { checkOutVisitor } from "@/server/operations/front-office.service";
export async function PATCH(request: Request, { params }: { params: Promise<{ visitorId: string }> }) {
  try { return successResponse({ visitor: await checkOutVisitor((await params).visitorId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
