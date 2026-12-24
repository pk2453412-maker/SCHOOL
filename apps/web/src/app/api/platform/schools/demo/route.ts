import { z } from "zod";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { respondPlatformError } from "@/server/platform/platform-api";
import { createPlatformSchool, PlatformSchoolProvisioningError } from "@/server/platform/school-provisioning.service";
import { isSchoolDemoWorkspace } from "@/server/platform/school-demo-environment";

const configuration = z.object({
  key: z.uuid(), schoolType: z.enum(["PRIVATE", "PUBLIC", "INTERNATIONAL"]),
  dataset: z.enum(["empty", "school-roster"]),
  days: z.coerce.number().int().min(1).max(90),
}).strict();

export async function POST(request: Request) {
  if (!isSchoolDemoWorkspace()) return errorResponse("NOT_FOUND", "Isolated demo workspace unavailable.", 404);
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to create a demo school.", 401);
  const input = configuration.safeParse(await request.json().catch(() => null));
  if (!input.success) return errorResponse("INVALID_INPUT", "Select a sample school type, dataset and expiry.", 400);
  const { key, schoolType, dataset, days } = input.data;
  const label = key.replaceAll("-", "").slice(0, 12);
  try {
    const school = await createPlatformSchool(actor, {
      idempotencyKey: key,
      school: {
        name: "Arclivo Demo School " + label.toUpperCase(), schoolCode: "DEMO-" + label.toUpperCase(),
        slug: "demo-" + label, schoolType, timezone: "Asia/Kolkata", countryCode: "IN", currency: "INR",
        email: "office-" + label + "@example.invalid",
      },
      setup: { acquisition: "DEMO", ownerName: "Example School Owner", ownerEmail: "owner-" + label + "@example.invalid" },
      academicSession: {
        name: "Sample academic year 2026–27", code: "2026-DEMO", startDate: "2026-04-01", endDate: "2027-03-31",
      },
    }, { dataset, days });
    return successResponse(school, 201);
  } catch (error) {
    if (error instanceof PlatformSchoolProvisioningError) return errorResponse(error.status === 403 ? "FORBIDDEN" : "INVALID_INPUT", error.message, error.status);
    return respondPlatformError(error);
  }
}
