import { NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createKpiTarget, listKpiTargets } from "@/server/analytics/dashboards.service";

export const dynamic = "force-dynamic";

const targetSchema = z.object({
  metricKey: z.string().min(2).max(100),
  name: z.string().min(2).max(160),
  targetValue: z.number().finite(),
  measurementPeriod: z.string().max(32).optional(),
  responsibleRole: z.string().max(64).optional(),
  warningBelowValue: z.number().finite().optional(),
});

export async function GET() {
  try {
    return successResponse(await listKpiTargets());
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = targetSchema.parse(await req.json());
    return successResponse(await createKpiTarget(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
