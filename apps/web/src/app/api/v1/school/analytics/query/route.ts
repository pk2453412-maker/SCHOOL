import { NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { runAnalyticsQuery } from "@/server/analytics/query-runtime.service";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    return successResponse(
      await runAnalyticsQuery(body.querySpec ?? body, {
        calculatedFields: Array.isArray(body.calculatedFields)
          ? (body.calculatedFields as Array<{ key: string; expression: Record<string, unknown> }>)
          : undefined,
        bypassCache: body.bypassCache === true,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
