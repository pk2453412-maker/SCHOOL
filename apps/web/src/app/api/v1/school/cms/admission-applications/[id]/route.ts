import { NextResponse } from "next/server";
import { getAdmissionApplicationDetail } from "@/server/cms/admissions-intake.service";
import { handleCmsApiError } from "@/server/cms/cms-api-helpers";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json({ data: await getAdmissionApplicationDetail(id) });
  } catch (err) {
    return handleCmsApiError(err);
  }
}
