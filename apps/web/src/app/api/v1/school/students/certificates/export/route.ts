import { NextResponse, type NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import {
  bulkGenerateStudioCertificates,
  draftStudioSingleCertificate,
  exportBulkCertificatesBundle,
  exportIssuedCertificateArtifact,
  exportSampleCertificateArtifact,
  transitionStudioCertificateWorkflow,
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
    const certificateId = sp.get("certificateId") ?? "";
    const format = sp.get("format") === "png" ? "png" : "pdf";
    if (!certificateId) {
      return errorResponse("INVALID_INPUT", "certificateId query parameter is required.", 400);
    }
    const artifact = await exportIssuedCertificateArtifact(certificateId, format);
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
      const artifact = await exportSampleCertificateArtifact(payload);
      return binaryFileResponse(artifact);
    }

    if (action === "DRAFT") {
      const created = await draftStudioSingleCertificate(payload);
      return successResponse(created, 201);
    }

    if (action === "BULK") {
      const res = await bulkGenerateStudioCertificates(payload);
      if (res.exportArtifact && returnEnvelope !== true) {
        return binaryFileResponse(res.exportArtifact);
      }
      return successResponse({
        succeeded: res.succeeded,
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

    if (action === "TRANSITION") {
      const certificateId = typeof payload.certificateId === "string" ? payload.certificateId : "";
      if (!certificateId) {
        return errorResponse("INVALID_INPUT", "certificateId is required.", 400);
      }
      const res = await transitionStudioCertificateWorkflow(certificateId, {
        action: payload.workflowAction,
        reason: payload.reason,
      });
      return successResponse(res);
    }

    if (action === "DOWNLOAD_BUNDLE") {
      const certificateIds = Array.isArray(payload.certificateIds)
        ? (payload.certificateIds.filter((v): v is string => typeof v === "string"))
        : [];
      if (certificateIds.length === 0) {
        return errorResponse("INVALID_INPUT", "Select at least one certificate to export.", 400);
      }
      const format = payload.format === "ZIP_INDIVIDUAL" ? "ZIP_INDIVIDUAL" : "PDF_COMBINED";
      const artifact = await exportBulkCertificatesBundle(certificateIds, format);
      return binaryFileResponse(artifact);
    }

    return errorResponse("UNSUPPORTED_ACTION", "Unsupported certificate export action.", 400);
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
