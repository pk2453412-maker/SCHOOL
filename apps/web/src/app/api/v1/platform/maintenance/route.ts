import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  createPlatformMaintenanceSchedule,
  listPlatformMaintenanceSchedules,
  PlatformOperationsError,
} from "@/server/platform/platform-operations.service";

function failure(error: PlatformOperationsError) {
  return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
}

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication is required." } }, { status: 401 });
  try {
    return NextResponse.json({ data: await listPlatformMaintenanceSchedules(actor) });
  } catch (error) {
    if (error instanceof PlatformOperationsError) return failure(error);
    throw error;
  }
}

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication is required." } }, { status: 401 });
  try {
    return NextResponse.json({ data: await createPlatformMaintenanceSchedule(actor, await request.json().catch(() => null)) }, { status: 201 });
  } catch (error) {
    if (error instanceof PlatformOperationsError) return failure(error);
    throw error;
  }
}
