import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolSupportCategories, SchoolSupportError } from "@/server/school/school-support.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try { return successResponse(await getSchoolSupportCategories(actor)); }
  catch (error) { if (error instanceof SchoolSupportError) return errorResponse(error.code,error.message,error.status); throw error; }
}
