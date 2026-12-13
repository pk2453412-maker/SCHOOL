import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createCustomDashboard, listCustomDashboards } from "@/server/analytics/dashboards.service";

export const dynamic = "force-dynamic";

const createDashSchema = z.object({
  name: z.string().min(2).max(160),
  description: z.string().max(500).optional(),
  presetRoleKey: z.string().max(64).optional(),
  widgetTypeKeys: z.array(z.string().max(80)).max(24).optional(),
});

export async function GET() {
  try {
    return successResponse(await listCustomDashboards());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = createDashSchema.parse(await req.json());
    return successResponse(await createCustomDashboard(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
