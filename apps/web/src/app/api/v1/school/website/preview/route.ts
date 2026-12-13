import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { createSchoolWebsitePreview, SchoolWebsiteError } from "@/server/school/school-website.service";

export async function POST(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error:{ code:"UNAUTHENTICATED",message:"Authentication required." }},{ status:401 });
  try {
    const body = await request.json().catch(() => ({})) as { releaseId?: string|null; pageSlug?: string };
    return NextResponse.json({ data: await createSchoolWebsitePreview(actor, body.releaseId ?? null, body.pageSlug ?? "") });
  } catch (error) { if (error instanceof SchoolWebsiteError) return NextResponse.json({ error:{ code:error.code,message:error.message }},{ status:error.status }); throw error; }
}
