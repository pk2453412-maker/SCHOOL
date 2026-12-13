import { NextRequest } from "next/server";
import { z } from "zod";
import { gridWidgetPlacementSchema } from "@arclivo/dashboards";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getCustomDashboard, updateCustomDashboardLayout } from "@/server/analytics/dashboards.service";

export const dynamic = "force-dynamic";

const patchDashSchema = z.object({
  name: z.string().min(2).max(160).optional(),
  expectedConcurrencyToken: z.string().max(64).optional(),
  placements: z.array(gridWidgetPlacementSchema).max(64).default([]),
});

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return successResponse(await getCustomDashboard(id));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = patchDashSchema.parse(await req.json());
    return successResponse(await updateCustomDashboardLayout(id, body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
