import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { updateSchoolWebsiteFooter, SchoolWebsiteError } from "@/server/school/school-website.service";

export async function PATCH(request: Request) {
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
    return NextResponse.json({ data: await updateSchoolWebsiteFooter(actor, body) });
  } catch (error) {
    if (error instanceof SchoolWebsiteError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    throw error;
  }
}
