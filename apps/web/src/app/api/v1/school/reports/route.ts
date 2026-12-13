import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createSavedReport, listSavedReports } from "@/server/analytics/reports.service";

export const dynamic = "force-dynamic";

const createReportSchema = z.object({
  name: z.string().min(2).max(160),
  description: z.string().max(500).optional(),
  datasetKey: z.string().max(80).optional(),
  templateCode: z.string().max(48).optional(),
  visualizationType: z.string().max(48).optional(),
  querySpec: z.record(z.string(), z.unknown()).optional(),
  calculatedFields: z
    .array(z.object({ key: z.string(), label: z.string(), expression: z.record(z.string(), z.unknown()) }))
    .optional(),
  pivotConfig: z
    .object({
      rowDimension: z.string(),
      columnDimension: z.string(),
      valueMeasure: z.string(),
      numeratorField: z.string().optional(),
      denominatorField: z.string().optional(),
    })
    .optional(),
});

export async function GET() {
  try {
    return successResponse(await listSavedReports());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = createReportSchema.parse(await req.json());
    return successResponse(await createSavedReport(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
