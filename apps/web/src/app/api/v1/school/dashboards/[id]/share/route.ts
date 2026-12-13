import { NextRequest } from "next/server";
import { z } from "zod";
import { $Enums } from "@arclivo/database/client";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { shareCustomDashboard } from "@/server/analytics/dashboards.service";

export const dynamic = "force-dynamic";

const shareDashSchema = z.object({
  shareScope: z.enum(["PRIVATE", "USER", "ROLE", "DEPARTMENT", "BRANCH", "SCHOOL"]),
  targetId: z.string().max(80).nullable().optional(),
  canEdit: z.boolean().optional(),
});

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = shareDashSchema.parse(await req.json());
    return successResponse(
      await shareCustomDashboard(id, {
        shareScope: $Enums.DashboardShareScope[body.shareScope],
        targetId: body.targetId,
        canEdit: body.canEdit,
      }),
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
