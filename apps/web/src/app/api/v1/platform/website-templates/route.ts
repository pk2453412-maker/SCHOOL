import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { listPlatformWebsiteTemplates, PlatformWebsiteError } from "@/server/platform/platform-website.service";

export async function GET() {
  const actor=await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({error:{code:"UNAUTHENTICATED",message:"Authentication required."}}, {status:401});
  try { return NextResponse.json({data:await listPlatformWebsiteTemplates(actor)}); }
  catch(error){ if(error instanceof PlatformWebsiteError) return NextResponse.json({error:{code:error.code,message:error.message}}, {status:error.status}); throw error; }
}
