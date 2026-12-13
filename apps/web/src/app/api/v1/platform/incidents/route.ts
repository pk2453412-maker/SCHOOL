import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { createPlatformIncident, PlatformOperationsError } from "@/server/platform/platform-operations.service";

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication is required." } }, { status: 401 });
  try {
    return NextResponse.json({ data: await createPlatformIncident(actor, await request.json()) }, { status: 201 });
  } catch (error) {
    if (error instanceof PlatformOperationsError) return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    throw error;
  }
}
