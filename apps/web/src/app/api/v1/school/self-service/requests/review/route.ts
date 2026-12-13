import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { listSchoolServiceRequests, reviewSchoolServiceRequest } from "@/server/self-service/self-service-requests.service";

const reviewSchema = z.object({
  requestId: z.string().uuid(),
  assignedToUserId: z.string().uuid().nullable().optional(),
  routedDepartment: z.string().trim().max(80).nullable().optional(),
  status: z.enum(["UNDER_REVIEW", "ADDITIONAL_INFORMATION_REQUIRED", "APPROVED", "REJECTED", "COMPLETED", "CANCELLED"]).optional(),
  resolutionNotes: z.string().trim().max(1000).nullable().optional(),
}).strict();

function errorResponse(error: unknown) {
  const status = typeof error === "object" && error !== null && "status" in error && typeof error.status === "number" ? error.status : 500;
  const message = error instanceof Error ? error.message : "Request review failed.";
  const code = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string" ? error.code : "REQUEST_REVIEW_ERROR";
  return NextResponse.json({ data: null, error: { code, message } }, { status });
}

export async function GET() {
  try {
    return NextResponse.json({ data: await listSchoolServiceRequests(), error: null });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const input = reviewSchema.parse(await request.json());
    return NextResponse.json({ data: await reviewSchoolServiceRequest(input), error: null });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ data: null, error: { code: "VALIDATION_ERROR", message: "Review details are invalid." } }, { status: 400 });
    }
    return errorResponse(error);
  }
}
