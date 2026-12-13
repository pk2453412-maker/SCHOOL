import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listOperationalAlerts, PlatformOperationsError } from "@/server/platform/platform-operations.service";

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication is required." } }, { status: 401 });
  try {
    return NextResponse.json({ data: await listOperationalAlerts(actor) });
  } catch (error) {
    if (error instanceof PlatformOperationsError) return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    throw error;
  }
}
