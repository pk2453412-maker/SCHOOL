import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import {
  createPlatformWebsiteProject,
  listPlatformWebsiteProjects,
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
  const url = new URL(request.url);
  try {
    return NextResponse.json({
      data: await listPlatformWebsiteProjects(actor, {
        page: Number(url.searchParams.get("page") ?? "0"),
        pageSize: Number(url.searchParams.get("pageSize") ?? "20"),
        search: url.searchParams.get("search") ?? undefined,
      }),
    });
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

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  try {
    const data = await createPlatformWebsiteProject(actor, await request.json());
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    if (error instanceof PlatformWebsiteError) {
      return NextResponse.json(
        { error: { code: error.code, message: error.message } },
        { status: error.status },
      );
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: { code: "INVALID_JSON", message: "The website creation request is invalid." } },
        { status: 400 },
      );
    }
    throw error;
  }
}
