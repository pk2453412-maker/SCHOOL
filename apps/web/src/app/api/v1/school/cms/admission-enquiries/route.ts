import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createInternalAdmissionEnquiry,
  listAdmissionEnquiries,
  updateAdmissionEnquiryStatus,
} from "@/server/cms/admissions-intake.service";
import { handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  id: z.uuid(),
  status: z.enum(["NEW", "CONTACTED", "FOLLOW_UP", "INTERESTED", "CONVERTED_TO_APPLICATION", "CLOSED"]),
  followUpNotes: z.string().max(1500).optional(),
}).strict();

export async function GET() {
  try {
    return NextResponse.json({ data: await listAdmissionEnquiries() });
  } catch (err) {
    return handleCmsApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    return NextResponse.json(
      { data: await createInternalAdmissionEnquiry(await parseSafeJson(request)) },
      { status: 201 },
    );
  } catch (err) {
    return handleCmsApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const parsed = patchSchema.parse(await parseSafeJson(request));
    return NextResponse.json({ data: await updateAdmissionEnquiryStatus(parsed.id, parsed.status, parsed.followUpNotes) });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
