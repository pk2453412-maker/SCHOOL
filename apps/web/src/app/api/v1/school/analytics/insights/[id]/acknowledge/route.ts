import { NextRequest } from "next/server";
import { z } from "zod";
import { $Enums } from "@arclivo/database/client";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { acknowledgeSchoolInsight } from "@/server/analytics/dashboards.service";

export const dynamic = "force-dynamic";

const ackSchema = z.object({
  nextState: z.enum(["REVIEWED", "ACKNOWLEDGED", "RESOLVED", "DISMISSED"]),
  note: z.string().max(400).optional(),
});

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = ackSchema.parse(await req.json());
    return successResponse(
      await acknowledgeSchoolInsight(id, {
        nextState: $Enums.AnalyticsInsightStatus[body.nextState],
        note: body.note,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
