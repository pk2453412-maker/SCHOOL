import type { NextRequest } from "next/server";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { platformQueryInput, respondPlatformError } from "@/server/platform/platform-api";
import { getPlatformSchools } from "@/server/platform/platform-reporting.service";
import {
  createPlatformSchool,
  PlatformSchoolProvisioningError,
} from "@/server/platform/school-provisioning.service";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  try {
    return successResponse(
      await getPlatformSchools(actor, platformQueryInput(request.nextUrl.searchParams)),
    );
  } catch (error) {
    return respondPlatformError(error);
  }
}

export async function POST(request: NextRequest) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return errorResponse("INVALID_INPUT", "Request body must be valid JSON.", 400);
  }
  try {
    return successResponse(await createPlatformSchool(actor, input), 201);
  } catch (error) {
    if (error instanceof PlatformSchoolProvisioningError) {
      const code =
        error.status === 403 ? "FORBIDDEN" : error.status === 409 ? "CONFLICT" : "INVALID_INPUT";
      return errorResponse(code, error.message, error.status);
    }
    if (error instanceof ZodError) {
      const message = error.issues
        .map((issue) => `${issue.path.join(".") || "request"}: ${issue.message}`)
        .join("; ");
      return errorResponse("INVALID_INPUT", message, 400);
    }
    return respondPlatformError(error);
  }
}
