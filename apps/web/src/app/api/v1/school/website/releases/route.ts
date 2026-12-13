import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { createSchoolWebsiteRelease, publishSchoolWebsiteRelease, SchoolWebsiteError } from "@/server/school/school-website.service";

export async function POST(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error:{ code:"UNAUTHENTICATED",message:"Authentication required." }},{ status:401 });
  try {
    const body = await request.json().catch(() => ({})) as { publish?: boolean; releaseId?: string };
    if (body.publish && body.releaseId) return NextResponse.json({ data: await publishSchoolWebsiteRelease(actor, body.releaseId) });
    return NextResponse.json({ data: await createSchoolWebsiteRelease(actor, body) }, { status: 201 });
  } catch (error) { if (error instanceof SchoolWebsiteError) return NextResponse.json({ error:{ code:error.code,message:error.message }},{ status:error.status }); throw error; }
}
