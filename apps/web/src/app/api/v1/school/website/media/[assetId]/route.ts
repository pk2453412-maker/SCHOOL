import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  deleteSchoolWebsiteMedia,
  updateSchoolWebsiteMediaApproval,
  WebsiteMediaError,
} from "@/server/school/website-media.service";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: { code: "INVALID_INPUT", message: "The request body must be valid JSON." } },
        { status: 400 },
      );
    }
    const { assetId } = await context.params;
    return NextResponse.json({ data: await updateSchoolWebsiteMediaApproval(actor, assetId, body) });
  } catch (error) {
    if (error instanceof WebsiteMediaError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    throw error;
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ assetId: string }> },
) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  try {
    const { assetId } = await context.params;
    return NextResponse.json({ data: await deleteSchoolWebsiteMedia(actor, assetId) });
  } catch (error) {
    if (error instanceof WebsiteMediaError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    throw error;
  }
}
