import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  generateIdCardsForStudents,
  listIdCardTemplates,
  listSchoolStudentIdCards,
  revokeStudentIdCard,
  saveIdCardTemplate,
} from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [cards, templates] = await Promise.all([
      listSchoolStudentIdCards(50),
      listIdCardTemplates(),
    ]);
    return successResponse({ cards, templates });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action?: "GENERATE_BULK" | "SAVE_TEMPLATE" | "REVOKE";
      cardId?: string;
      reason?: string;
      template?: unknown;
      studentIds?: string[];
      templateId?: string;
      academicSessionId?: string | null;
      orientation?: "PORTRAIT" | "LANDSCAPE";
    };

    if (body.action === "SAVE_TEMPLATE") {
      const saved = await saveIdCardTemplate(body.template ?? body);
      return successResponse(saved, 201);
    }

    if (body.action === "REVOKE") {
      if (!body.cardId) return errorResponse("INVALID_INPUT", "cardId is required.", 400);
      const revoked = await revokeStudentIdCard(body.cardId, body.reason ?? "Revoked by school office");
      return successResponse(revoked);
    }

    const generated = await generateIdCardsForStudents({
      studentIds: body.studentIds ?? [],
      templateId: body.templateId,
      academicSessionId: body.academicSessionId,
      orientation: body.orientation ?? "PORTRAIT",
    });
    return successResponse(generated, 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
