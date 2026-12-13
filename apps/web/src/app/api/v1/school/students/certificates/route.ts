import { type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  listCertificateTemplates,
  listSchoolStudentCertificates,
  saveCertificateTemplate,
  transitionStudentCertificate,
} from "@/server/students/student-docs-cards-certs.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [certificates, templates] = await Promise.all([
      listSchoolStudentCertificates(50),
      listCertificateTemplates(),
    ]);
    return successResponse({ certificates, templates });
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      action?: "SAVE_TEMPLATE" | "APPROVE" | "ISSUE" | "CANCEL" | "REISSUE";
      certificateId?: string;
      reason?: string;
      template?: unknown;
    };

    if (body.action === "SAVE_TEMPLATE") {
      const saved = await saveCertificateTemplate(body.template ?? body);
      return successResponse(saved, 201);
    }

    if (!body.certificateId || !body.action) {
      return errorResponse("INVALID_INPUT", "certificateId and action are required.", 400);
    }

    const updated = await transitionStudentCertificate(body.certificateId, {
      action: body.action,
      reason: body.reason,
    });
    return successResponse(updated);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
