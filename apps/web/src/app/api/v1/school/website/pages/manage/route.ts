import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { SchoolWebsiteError } from "@/server/school/school-website.service";
import { manageSchoolWebsitePageAction } from "@/server/school/school-website-v2.service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_INPUT", message: "Request body must be valid JSON." } },
      { status: 400 },
    );
  }
  try {
    return NextResponse.json({ data: await manageSchoolWebsitePageAction(actor, body) });
  } catch (error) {
    if (error instanceof SchoolWebsiteError) {
      return NextResponse.json(
        { error: { code: error.code, message: error.message } },
        { status: error.status },
      );
    }
    throw error;
  }
}
