import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { uploadPlatformSupportAttachment, PlatformSupportError } from "@/server/platform/platform-support.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, context: { params: Promise<{ ticketId: string }> }) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Authentication required." } }, { status: 401 });
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: { code: "INVALID_INPUT", message: "A support attachment file is required." } }, { status: 400 });
  if (file.size > 10 * 1024 * 1024) return NextResponse.json({ error: { code: "INVALID_ATTACHMENT", message: "Support attachments may not exceed 10 MB." } }, { status: 400 });
  const visibility = form.get("visibility") === "INTERNAL" ? "INTERNAL" : "PUBLIC";
  try {
    const { ticketId } = await context.params;
    const data = await uploadPlatformSupportAttachment(actor, ticketId, file.name, file.type || "application/octet-stream", Buffer.from(await file.arrayBuffer()), visibility);
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    if (error instanceof PlatformSupportError) return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    throw error;
  }
}
