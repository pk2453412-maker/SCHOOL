import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { successResponse } from "@/server/api-response";
import { returnHostelGatePass } from "@/server/operations/hostel.service";

export async function POST(_request: Request, context: { params: Promise<{ passId: string }> }) {
  try { const { passId } = await context.params; return successResponse({ pass: await returnHostelGatePass(passId) }); }
  catch (error) { return handleSchoolApiError(error); }
}
