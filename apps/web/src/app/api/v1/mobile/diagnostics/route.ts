import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { recordMobileDiagnostic } from "@/server/mobile/mobile-core.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    return successResponse(await recordMobileDiagnostic(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
