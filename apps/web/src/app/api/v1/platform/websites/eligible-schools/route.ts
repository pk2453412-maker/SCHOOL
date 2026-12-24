import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  listPlatformWebsiteCreationSchools,
  PlatformWebsiteError,
} from "@/server/platform/platform-website.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  const params = new URL(request.url).searchParams;
  const search = params.get("search") ?? undefined;
  const schoolId = params.get("schoolId") ?? undefined;
  try {
    const data = await listPlatformWebsiteCreationSchools(actor, { search, schoolId });
    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof PlatformWebsiteError) {
      return NextResponse.json(
        { error: { code: error.code, message: error.message } },
        { status: error.status },
      );
    }
    throw error;
  }
}
