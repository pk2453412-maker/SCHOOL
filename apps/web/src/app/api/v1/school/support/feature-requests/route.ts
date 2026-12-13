import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { createSchoolFeatureRequest, SchoolSupportError } from "@/server/school/school-support.service";

export async function POST(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Authentication is required." } }, { status: 401 });
  try {
    return NextResponse.json({ data: await createSchoolFeatureRequest(actor, await request.json()) }, { status: 201 });
  } catch (error) {
    if (error instanceof SchoolSupportError) return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    throw error;
  }
}
