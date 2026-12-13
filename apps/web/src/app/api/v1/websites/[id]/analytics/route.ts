import { NextResponse } from "next/server";
import { getWebsiteAnalyticsDashboardData } from "@/server/publishing/analytics.service";
import { handleWebsitePublishingError } from "@/server/publishing/publishing-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const days = Number(url.searchParams.get("days") ?? "30") || 30;
    return NextResponse.json({ data: await getWebsiteAnalyticsDashboardData(id, days) });
  } catch (error) {
    return handleWebsitePublishingError(error);
  }
}
