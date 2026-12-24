import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  listPlatformSupportSlaPolicies,
  PlatformSupportError,
  updatePlatformSupportSlaPolicy,
} from "@/server/platform/platform-support.service";

function failure(error: PlatformSupportError) {
  return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
}

export async function GET() {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Authentication is required." } }, { status: 401 });
  try {
    return NextResponse.json({ data: await listPlatformSupportSlaPolicies(actor) });
  } catch (error) {
    if (error instanceof PlatformSupportError) return failure(error);
    throw error;
  }
}

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Authentication is required." } }, { status: 401 });
  try {
    return NextResponse.json({ data: await updatePlatformSupportSlaPolicy(actor, await request.json().catch(() => null)) });
  } catch (error) {
    if (error instanceof PlatformSupportError) return failure(error);
    throw error;
  }
}
