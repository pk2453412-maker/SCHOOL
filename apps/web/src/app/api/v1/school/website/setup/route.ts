import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { SchoolWebsiteError } from "@/server/school/school-website.service";
import {
  completeSchoolWebsiteSetup,
  getSchoolWebsiteSetupContext,
  saveSchoolWebsiteSetupProgress,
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
    return NextResponse.json({ data: await getSchoolWebsiteSetupContext(actor) });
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

export async function PATCH(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_INPUT", message: "Valid JSON payload required." } },
      { status: 400 },
    );
  }
  try {
    return NextResponse.json({ data: await saveSchoolWebsiteSetupProgress(actor, body) });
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
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_INPUT", message: "Valid JSON payload required." } },
      { status: 400 },
    );
  }
  try {
    return NextResponse.json({ data: await completeSchoolWebsiteSetup(actor, body) }, { status: 201 });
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
