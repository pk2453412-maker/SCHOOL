import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { SchoolWebsiteError } from "@/server/school/school-website.service";
import {
  getSchoolWebsiteOverviewData,
  markSchoolWebsiteMobileReviewed,
} from "@/server/school/school-website-v2.service";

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
    return NextResponse.json({ data: await getSchoolWebsiteOverviewData(actor) });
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

export async function POST(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  if (body.action !== "mark-mobile-reviewed") {
    return NextResponse.json(
      { error: { code: "INVALID_INPUT", message: "Unsupported overview action." } },
      { status: 400 },
    );
  }
  try {
    return NextResponse.json({ data: await markSchoolWebsiteMobileReviewed(actor) });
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
