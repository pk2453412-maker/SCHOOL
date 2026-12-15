import { NextResponse } from "next/server";
import { getPublicPlatformStatusSnapshot } from "@/server/marketing/platform-status.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const snapshot = await getPublicPlatformStatusSnapshot();
  return NextResponse.json(snapshot, { status: 200 });
}
