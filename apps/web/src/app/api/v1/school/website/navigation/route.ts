import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { updateSchoolWebsiteNavigation, SchoolWebsiteError } from "@/server/school/school-website.service";

export async function PATCH(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return NextResponse.json({error:{code:"UNAUTHENTICATED",message:"Authentication required."}}, {status:401});
  try { return NextResponse.json({data: await updateSchoolWebsiteNavigation(actor, await request.json())}); }
  catch (error) { if (error instanceof SchoolWebsiteError) return NextResponse.json({error:{code:error.code,message:error.message}}, {status:error.status}); throw error; }
}
