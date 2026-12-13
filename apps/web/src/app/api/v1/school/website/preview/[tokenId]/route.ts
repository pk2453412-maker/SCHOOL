import { NextResponse } from "next/server";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import {
  revokeSchoolWebsitePreviewToken,
  SchoolWebsiteError,
} from "@/server/school/school-website.service";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ tokenId: string }> },
) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Authentication required." } },
      { status: 401 },
    );
  }
  try {
    const { tokenId } = await context.params;
    return NextResponse.json({ data: await revokeSchoolWebsitePreviewToken(actor, tokenId) });
  } catch (error) {
    if (error instanceof SchoolWebsiteError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.status });
    }
    throw error;
  }
}
