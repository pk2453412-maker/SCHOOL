import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { scheduleSavedReport } from "@/server/analytics/reports.service";

export const dynamic = "force-dynamic";

const scheduleSchema = z.object({
  frequency: z.enum(["DAILY", "WEEKLY", "MONTHLY", "END_OF_TERM", "CRON_CUSTOM"]),
  format: z.enum(["CSV", "XLSX", "PDF"]).optional(),
  runAtHourUtc: z.number().int().min(0).max(23).optional(),
  dayOfWeek: z.number().int().min(0).max(6).optional(),
  dayOfMonth: z.number().int().min(1).max(28).optional(),
  recipientUserIds: z.array(z.string().uuid()).optional(),
});

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = scheduleSchema.parse(await req.json());
    return successResponse(await scheduleSavedReport(id, body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
