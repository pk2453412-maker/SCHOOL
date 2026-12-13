import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { downloadSchoolSupportAttachment, SchoolSupportError } from "@/server/school/school-support.service";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, context: { params: Promise<{ ticketId: string; attachmentId: string }> }) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Authentication required." } }, { status: 401 });
  try {
    const { ticketId, attachmentId } = await context.params;
    const file = await downloadSchoolSupportAttachment(actor, ticketId, attachmentId);
    return new NextResponse(file.bytes, {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Disposition": `attachment; filename="${file.filename.replaceAll("\"", "_")}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof SchoolSupportError) return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    throw error;
  }
}
