import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { getSavedReport, updateSavedReport } from "@/server/analytics/reports.service";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  name: z.string().min(2).max(160).optional(),
  description: z.string().max(500).optional(),
  visualizationType: z.string().max(48).optional(),
  querySpec: z.record(z.string(), z.unknown()).optional(),
  calculatedFields: z
    .array(z.object({ key: z.string(), label: z.string(), expression: z.record(z.string(), z.unknown()) }))
    .optional(),
  pivotConfig: z.record(z.string(), z.unknown()).nullable().optional(),
});

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return successResponse(await getSavedReport(id));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const body = patchSchema.parse(await req.json());
    return successResponse(await updateSavedReport(id, body));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
