import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { releaseStudentPickup } from "@/server/operations/front-office.service";
export async function POST(request: Request, { params }: { params: Promise<{ pickupId: string }> }) {
  try { return successResponse({ pickup: await releaseStudentPickup((await params).pickupId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
