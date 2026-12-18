import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  listSchoolWebsiteMedia,
  uploadSchoolWebsiteMedia,
  WebsiteMediaError,
} from "@/server/school/website-media.service";
import { listSchoolWebsiteMediaLibraryData } from "@/server/school/website-media-v2.service";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  try {
    const url = new URL(request.url);
    if (url.searchParams.get("enriched") === "1") {
      return NextResponse.json({ data: await listSchoolWebsiteMediaLibraryData(actor) });
    }
    return NextResponse.json({ data: { items: await listSchoolWebsiteMedia(actor) } });
  } catch (error) {
    if (error instanceof WebsiteMediaError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    throw error;
  }
}

export async function POST(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: { code: "INVALID_INPUT", message: "Multipart form data is required." } },
      { status: 400 },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: { code: "INVALID_INPUT", message: "A website media file is required." } },
      { status: 400 },
    );
  }

  const categoryRaw = String(form.get("category") ?? "website");
  const category =
    categoryRaw === "gallery" || categoryRaw === "banners" || categoryRaw === "branding"
      ? categoryRaw
      : "website";
  const altText = form.get("altText") ? String(form.get("altText")) : undefined;
  const usageKind = form.get("usageKind") ? String(form.get("usageKind")) : "section";
  const consentRaw = String(form.get("consentStatus") ?? "PENDING");
  const consentStatus =
    consentRaw === "NOT_REQUIRED" || consentRaw === "VERIFIED" ? consentRaw : "PENDING";
  const approvedForPublic = form.get("approvedForPublic") === "true";

  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const data = await uploadSchoolWebsiteMedia(actor, {
      filename: file.name,
      mimeType: file.type || "application/octet-stream",
      bytes,
      category,
      usageKind,
      altText,
      consentStatus,
      approvedForPublic,
    });
    return NextResponse.json({ data }, { status: 201 });
  } catch (error) {
    if (error instanceof WebsiteMediaError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    throw error;
  }
}
