import { type NextRequest } from "next/server";
import { z } from "zod";
import { successResponse } from "@/server/api-response";
import {
  approveMessageTemplateVersion,
  createOrUpdateMessageTemplate,
  listMessageTemplates,
} from "@/server/communication/templates-consent.service";
import { handleSchoolApiError } from "@/server/school/api-route-helper";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const channel = sp.get("channel") ?? undefined;
    const language = sp.get("language") ?? undefined;
    const status = sp.get("status") ?? undefined;
    return successResponse(
      await listMessageTemplates({
        channel: channel as never,
        language,
        status,
      }),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    return successResponse(await createOrUpdateMessageTemplate(body), 201);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = z
      .object({
        templateId: z.uuid(),
        versionId: z.uuid(),
        decision: z.enum(["APPROVED", "REJECTED"]),
      })
      .parse(await request.json());
    return successResponse(
      await approveMessageTemplateVersion(body.templateId, body.versionId, body.decision),
    );
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
