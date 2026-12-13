import { NextResponse } from "next/server";
import { getSchoolCmsDashboardMetrics } from "@/server/cms/cms.service";
import { handleCmsApiError } from "@/server/cms/cms-api-helpers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ data: await getSchoolCmsDashboardMetrics() });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
