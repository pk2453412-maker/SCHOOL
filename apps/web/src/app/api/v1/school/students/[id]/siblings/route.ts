import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  linkStudentSiblings,
  searchPotentialStudentSiblings,
} from "@/server/students/guardian-account.service";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const q = new URL(request.url).searchParams.get("q") ?? "";
    const candidates = await searchPotentialStudentSiblings(id, q);
    return successResponse({ candidates });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const linked = await linkStudentSiblings(id, body);
    return successResponse(linked, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
