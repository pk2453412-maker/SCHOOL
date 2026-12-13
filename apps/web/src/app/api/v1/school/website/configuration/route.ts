import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  getSchoolWebsiteConfiguration,
  SchoolWebsiteError,
} from "@/server/school/school-website.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  try {
    return NextResponse.json({ data: await getSchoolWebsiteConfiguration(actor) });
  } catch (error) {
    if (error instanceof SchoolWebsiteError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    throw error;
  }
}
