import { type NextRequest } from "next/server";
import { successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { generateIdCardsForStudents } from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const generated = await generateIdCardsForStudents({
      ...body,
      studentIds: [id],
    });
    return successResponse(generated, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
