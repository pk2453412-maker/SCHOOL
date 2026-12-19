import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  submitProfileCorrectionRequest,
  submitServiceRequest,
  getUserRequests,
} from "@/server/self-service/self-service-requests.service";

const profileCorrectionSchema = z
  .object({
    entityType: z.enum(["STUDENT", "EMPLOYEE", "GUARDIAN"]),
    entityId: z.string().uuid(),
    currentValues: z.record(z.string(), z.unknown()),
    requestedValues: z.record(z.string(), z.unknown()),
    reason: z.string().trim().min(1).max(500),
  })
  .strict();

const serviceRequestSchema = z
  .object({
    category: z.enum([
      "PROFILE_CORRECTION",
      "ATTENDANCE_CORRECTION",
      "DOCUMENT_REQUEST",
      "FEE_ENQUIRY",
      "ACADEMIC_ENQUIRY",
      "TECHNICAL_ISSUE",
      "GENERAL_SUPPORT",
      "OTHER",
    ]),
    subject: z.string().trim().min(1).max(200),
    description: z.string().trim().min(1).max(2000),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  })
  .strict();

function extractErrorResponse(error: unknown, defaultCode: string, defaultMessage: string) {
  if (error instanceof z.ZodError) {
    return NextResponse.json(
      { data: null, error: { code: "VALIDATION_ERROR", message: "Invalid request data" } },
      { status: 400 },
    );
  }
  const status =
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof (error as { status: unknown }).status === "number"
      ? (error as { status: number }).status
      : 500;
  const safeStatus = status >= 400 && status < 600 ? status : 500;
  const safeMessage =
    safeStatus < 500 && error instanceof Error && error.message ? error.message : defaultMessage;
  return NextResponse.json(
    {
      data: null,
      error: { code: defaultCode, message: safeMessage },
    },
    { status: safeStatus },
  );
}

export async function GET() {
  try {
    const data = await getUserRequests();
    return NextResponse.json({ data, error: null });
  } catch (error: unknown) {
    return extractErrorResponse(error, "REQUESTS_ERROR", "Failed to fetch requests");
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const { type, ...requestData } = body;

    if (type === "profile_correction") {
      const validated = profileCorrectionSchema.parse(requestData);
      const result = await submitProfileCorrectionRequest(validated);
      return NextResponse.json({ data: result, error: null });
    }

    if (type === "service_request") {
      const validated = serviceRequestSchema.parse(requestData);
      const result = await submitServiceRequest(validated);
      return NextResponse.json({ data: result, error: null });
    }

    return NextResponse.json(
      { data: null, error: { code: "INVALID_REQUEST_TYPE", message: "Invalid request type" } },
      { status: 400 },
    );
  } catch (error: unknown) {
    return extractErrorResponse(error, "SUBMISSION_ERROR", "Failed to submit request");
  }
}
