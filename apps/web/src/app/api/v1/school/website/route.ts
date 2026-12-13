import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { getSchoolWebsite, updateSchoolWebsiteTheme, SchoolWebsiteError } from "@/server/school/school-website.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: { code:"UNAUTHENTICATED", message:"Authentication required." } }, { status: 401 });
  try { return NextResponse.json({ data: await getSchoolWebsite(actor) }); }
  catch (error) { if (error instanceof SchoolWebsiteError) return NextResponse.json({ error:{ code:error.code,message:error.message } },{ status:error.status }); throw error; }
}

export async function PATCH(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({ error: { code:"UNAUTHENTICATED", message:"Authentication required." } }, { status: 401 });
  try {
    let input: unknown;
    try { input = await request.json(); } catch { return NextResponse.json({ error:{ code:"INVALID_INPUT",message:"The request body must be valid JSON." }},{ status:400 }); }
    return NextResponse.json({ data: await updateSchoolWebsiteTheme(actor,input) });
  } catch (error) { if (error instanceof SchoolWebsiteError) return NextResponse.json({ error:{ code:error.code,message:error.message } },{ status:error.status }); throw error; }
}
