import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { getPlatformSystemHealth } from "@/server/platform/platform-monitoring.service";
import { respondPlatformError } from "@/server/platform/platform-api";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return NextResponse.json({ data: null, error: { code: "UNAUTHENTICATED", message: "Authentication required." } }, { status: 401 });
  }
  try {
    return NextResponse.json({ data: await getPlatformSystemHealth(actor), error: null });
  } catch (error) {
    return respondPlatformError(error);
  }
}
