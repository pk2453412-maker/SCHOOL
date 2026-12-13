import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { escalatePlatformSupportTicket, PlatformSupportError } from "@/server/platform/platform-support.service";

export async function POST(request: Request, context: { params: Promise<{ ticketId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication is required." } }, { status: 401 });
  try {
    const { ticketId } = await context.params;
    const data = await escalatePlatformSupportTicket(actor, ticketId, await request.json());
    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof PlatformSupportError) return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    throw error;
  }
}
