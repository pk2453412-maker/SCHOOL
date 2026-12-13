import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  createOrPublishPlatformWebsiteRelease,
  PlatformWebsiteError,
} from "@/server/platform/platform-website.service";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  try {
    const body = (await request.json().catch(() => ({}))) as {
      publish?: boolean;
      releaseId?: string;
      label?: string;
    };
    const { id } = await params;
    const result = await createOrPublishPlatformWebsiteRelease(actor, id, body);
    return NextResponse.json({ data: result }, { status: body.publish ? 200 : 201 });
  } catch (error) {
    if (error instanceof PlatformWebsiteError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    throw error;
  }
}
