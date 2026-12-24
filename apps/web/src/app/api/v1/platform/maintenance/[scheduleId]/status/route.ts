import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { PlatformOperationsError, updatePlatformMaintenanceScheduleStatus } from "@/server/platform/platform-operations.service";

export async function POST(request: Request, context: { params: Promise<{ scheduleId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication is required." } }, { status: 401 });
  try {
    const { scheduleId } = await context.params;
    return NextResponse.json({ data: await updatePlatformMaintenanceScheduleStatus(actor, scheduleId, await request.json().catch(() => null)) });
  } catch (error) {
    if (error instanceof PlatformOperationsError) return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    throw error;
  }
}
