import { NextResponse } from "next/server";
import { listSimpleCmsTable, saveSimpleCmsModuleDraft } from "@/server/cms/cms.service";
import { handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

export const dynamic = "force-dynamic";

const MODULE_TABLE_MAP = {
  academics: "academic_programs",
  facilities: "public_facilities",
  achievements: "public_achievements",
  testimonials: "public_testimonials",
  fees: "public_fee_information",
  downloads: "public_downloads",
  disclosures: "disclosure_documents",
  careers: "job_openings",
  alumni: "alumni_profiles",
  videos: "public_videos",
} as const;

type ValidModuleKey = keyof typeof MODULE_TABLE_MAP;

export async function GET(_request: Request, context: { params: Promise<{ moduleKey: string }> }) {
  try {
    const { moduleKey } = await context.params;
    if (!(moduleKey in MODULE_TABLE_MAP)) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Unsupported CMS module." } }, { status: 404 });
    }
    return NextResponse.json({ data: await listSimpleCmsTable(MODULE_TABLE_MAP[moduleKey as ValidModuleKey]) });
  } catch (err) {
    return handleCmsApiError(err);
  }
}

export async function POST(request: Request, context: { params: Promise<{ moduleKey: string }> }) {
  try {
    const { moduleKey } = await context.params;
    if (!(moduleKey in MODULE_TABLE_MAP)) {
      return NextResponse.json({ error: { code: "NOT_FOUND", message: "Unsupported CMS module." } }, { status: 404 });
    }
    const body = await parseSafeJson(request);
    return NextResponse.json(
      { data: await saveSimpleCmsModuleDraft(moduleKey as ValidModuleKey, body) },
      { status: 201 },
    );
  } catch (err) {
    return handleCmsApiError(err);
  }
}
