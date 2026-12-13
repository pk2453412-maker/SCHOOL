import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { publishCustomDashboard } from "@/server/analytics/dashboards.service";

export const dynamic = "force-dynamic";

export async function POST(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return successResponse(await publishCustomDashboard(id));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
