import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  createSchoolWebsitePage,
  getSchoolWebsite,
  SchoolWebsiteError,
} from "@/server/school/school-website.service";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  try {
    const website = await getSchoolWebsite(actor);
    return NextResponse.json({ data: { pages: website.pages ?? [] } });
  } catch (error) {
    if (error instanceof SchoolWebsiteError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    throw error;
  }
}

export async function POST(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: { code: "INVALID_INPUT", message: "The request body must be valid JSON." } },
        { status: 400 },
      );
    }
    const created = await createSchoolWebsitePage(actor, body);
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (error) {
    if (error instanceof SchoolWebsiteError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    throw error;
  }
}
