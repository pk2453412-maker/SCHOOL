import { NextResponse, type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  exportExistingIdCardsBundle,
  exportSampleIdCardArtifact,
  issueStudioIdCards,
} from "@/server/students/student-document-studio.service";

export const dynamic = "force-dynamic";

function binaryFileResponse(artifact: { buffer: Buffer; mimeType: string; fileName: string }) {
  return new NextResponse(new Uint8Array(artifact.buffer), {
    status: 200,
    headers: {
      "Content-Type": artifact.mimeType,
      "Content-Disposition": `attachment; filename="${artifact.fileName}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(request: NextRequest) {
  try {
    const sp = new URL(request.url).searchParams;
    const cardId = sp.get("cardId") ?? "";
    const formatParam = sp.get("format") ?? "pdf";
    const format =
      formatParam === "png_front"
        ? "PNG_FRONT"
        : formatParam === "png_back"
          ? "PNG_BACK"
          : "PDF_INDIVIDUAL";
    if (!cardId) {
      return errorResponse("INVALID_INPUT", "cardId query parameter is required.", 400);
    }
    const artifact = await exportExistingIdCardsBundle({ cardIds: [cardId], format });
    return binaryFileResponse(artifact);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") {
      return errorResponse("INVALID_INPUT", "Request JSON body is required.", 400);
    }

    const action = body.action;
    const returnEnvelope = body.returnEnvelope;
    const payload = { ...body };
    delete payload.action;
    delete payload.returnEnvelope;

    if (action === "SAMPLE") {
      const artifact = await exportSampleIdCardArtifact(payload);
      return binaryFileResponse(artifact);
    }

    if (action === "EXPORT_EXISTING") {
      const artifact = await exportExistingIdCardsBundle(payload);
      return binaryFileResponse(artifact);
    }

    if (action === "ISSUE") {
      const res = await issueStudioIdCards(payload);
      if (res.exportArtifact && returnEnvelope !== true) {
        return binaryFileResponse(res.exportArtifact);
      }
      return successResponse({
        issued: res.issued,
        failed: res.failed,
        artifact: res.exportArtifact
          ? {
              fileName: res.exportArtifact.fileName,
              mimeType: res.exportArtifact.mimeType,
              base64: res.exportArtifact.buffer.toString("base64"),
            }
          : null,
      });
    }

    return errorResponse("UNSUPPORTED_ACTION", "Unsupported ID card export action.", 400);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
