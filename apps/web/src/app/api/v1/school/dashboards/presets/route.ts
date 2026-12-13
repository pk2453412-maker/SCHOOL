import { NextRequest } from "next/server";
import { z } from "zod";
import { ROLE_DASHBOARD_PRESETS } from "@arclivo/dashboards";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { createCustomDashboard } from "@/server/analytics/dashboards.service";

export const dynamic = "force-dynamic";

export async function GET() {
  return successResponse({ presets: ROLE_DASHBOARD_PRESETS });
}

export async function POST(req: NextRequest) {
  try {
    const body = z
      .object({
        presetRoleKey: z.string().min(2).max(64),
        name: z.string().min(2).max(160).optional(),
      })
      .parse(await req.json());

    return successResponse(
      await createCustomDashboard({
        name: body.name ?? `${body.presetRoleKey} Dashboard`,
        presetRoleKey: body.presetRoleKey,
      }),
      201,
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
