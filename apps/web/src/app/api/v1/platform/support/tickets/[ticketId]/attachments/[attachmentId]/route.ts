import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { downloadPlatformSupportAttachment, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, context: { params: Promise<{ ticketId: string; attachmentId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Authentication required." } }, { status: 401 });
  try {
    const { ticketId, attachmentId } = await context.params;
    const file = await downloadPlatformSupportAttachment(actor, ticketId, attachmentId);
    return new NextResponse(file.bytes, {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `attachment; filename="${file.filename.replaceAll("\"", "_")}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof PlatformSupportError) return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    throw error;
  }
}
