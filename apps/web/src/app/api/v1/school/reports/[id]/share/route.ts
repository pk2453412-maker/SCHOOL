import { NextRequest } from "next/server";
import { z } from "zod";
import { $Enums } from "@arclivo/database/client";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { shareSavedReport } from "@/server/analytics/reports.service";

export const dynamic = "force-dynamic";

const shareSchema = z.object({
  shareScope: z.enum(["PRIVATE", "USER", "ROLE", "DEPARTMENT", "BRANCH", "SCHOOL"]),
  targetId: z.string().max(80).nullable().optional(),
  canExport: z.boolean().optional(),
});

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = shareSchema.parse(await req.json());
    return successResponse(
      await shareSavedReport(id, {
        shareScope: $Enums.DashboardShareScope[body.shareScope],
        targetId: body.targetId,
        canExport: body.canExport,
      }),
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
