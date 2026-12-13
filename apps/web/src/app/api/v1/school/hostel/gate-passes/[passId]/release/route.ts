import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { successResponse } from "@/server/api-response";
import { releaseHostelGatePass } from "@/server/operations/hostel.service";

export async function POST(request: Request, context: { params: Promise<{ passId: string }> }) {
  try { const { passId } = await context.params; return successResponse({ pass: await releaseHostelGatePass(passId, await request.json()) }); }
  catch (error) { return handleSchoolApiError(error); }
}
