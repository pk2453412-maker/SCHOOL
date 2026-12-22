import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createInternalContactEnquiry,
  listContactEnquiries,
  updateContactEnquiryStatus,
} from "@/server/cms/admissions-intake.service";
import { handleCmsApiError, parseSafeJson } from "@/server/cms/cms-api-helpers";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  id: z.uuid(),
  status: z.enum(["NEW", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"]),
  internalNotes: z.string().max(1500).optional(),
}).strict();

export async function GET() {
  try {
    return NextResponse.json({ data: await listContactEnquiries() });
  } catch (err) {
    return handleCmsApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    return NextResponse.json(
      { data: await createInternalContactEnquiry(await parseSafeJson(request)) },
      { status: 201 },
    );
  } catch (err) {
    return handleCmsApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const parsed = patchSchema.parse(await parseSafeJson(request));
    return NextResponse.json({ data: await updateContactEnquiryStatus(parsed.id, parsed.status, parsed.internalNotes) });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
