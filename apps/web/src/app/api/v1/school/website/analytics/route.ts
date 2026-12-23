import { NextResponse } from "next/server";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getWebsiteAnalyticsDashboardData } from "@/server/publishing/analytics.service";
import { WebsitePublishingError } from "@/server/publishing/publishing-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  try {
    const rawDays = Number(new URL(request.url).searchParams.get("days") ?? "30");
    const days = Number.isFinite(rawDays) ? Math.min(Math.max(rawDays, 1), 365) : 30;
    const website = await withTenantTransaction(
      getPrismaClient(),
      { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
      (tx) => tx.website.findUnique({ where: { schoolId: actor.schoolId }, select: { id: true } }),
    );
    if (!website) {
      return NextResponse.json(
        { error: { code: "WEBSITE_NOT_FOUND", message: "School website not initialized." } },
        { status: 404 },
      );
    }
    const analytics = await getWebsiteAnalyticsDashboardData(website.id, days);
    return NextResponse.json({ data: analytics });
  } catch (error) {
    if (error instanceof WebsitePublishingError) {
      return NextResponse.json(
        { error: { code: error.code, message: error.message } },
        { status: error.status },
      );
    }
    throw error;
  }
}
