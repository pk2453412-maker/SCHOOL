import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { checkInVisitor } from "@/server/operations/front-office.service";
export async function POST(request: Request) {
  try { return successResponse({ visitor: await checkInVisitor(await request.json()) }, 201); }
  catch (error) { return handleSchoolApiError(error); }
}
