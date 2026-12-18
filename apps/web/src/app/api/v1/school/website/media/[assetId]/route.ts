import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  deleteSchoolWebsiteMedia,
  updateSchoolWebsiteMediaApproval,
  WebsiteMediaError,
} from "@/server/school/website-media.service";
import {
  replaceSchoolWebsiteMediaBytes,
  updateSchoolWebsiteMediaMetadata,
} from "@/server/school/website-media-v2.service";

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
    const obj = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
    if ("filename" in obj || "category" in obj || "altText" in obj) {
      return NextResponse.json({ data: await updateSchoolWebsiteMediaMetadata(actor, assetId, body) });
    }
    return NextResponse.json({ data: await updateSchoolWebsiteMediaApproval(actor, assetId, body) });
  } catch (error) {
    if (error instanceof WebsiteMediaError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    throw error;
  }
}

export async function PUT(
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
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: { code: "INVALID_INPUT", message: "Replacement file is required." } },
        { status: 400 },
      );
    }
    const { assetId } = await context.params;
    const bytes = Buffer.from(await file.arrayBuffer());
    return NextResponse.json({
      data: await replaceSchoolWebsiteMediaBytes(actor, assetId, {
        fileName: file.name,
        mimeType: file.type,
        bytes,
      }),
    });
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
