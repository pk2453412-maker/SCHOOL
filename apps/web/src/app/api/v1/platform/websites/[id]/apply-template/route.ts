import { NextResponse } from "next/server";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { applyPlatformWebsiteTemplate, PlatformWebsiteError } from "@/server/platform/platform-website.service";

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  const actor=await getVerifiedPlatformActor();
  if (!actor) return NextResponse.json({error:{code:"UNAUTHENTICATED",message:"Authentication required."}}, {status:401});
  try { const {id}=await params; return NextResponse.json({data:await applyPlatformWebsiteTemplate(actor,id,await request.json())}); }
  catch(error){ if(error instanceof PlatformWebsiteError) return NextResponse.json({error:{code:error.code,message:error.message}}, {status:error.status}); throw error; }
}
