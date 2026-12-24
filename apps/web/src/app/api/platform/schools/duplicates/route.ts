import { z } from "zod";
import { getVerifiedPlatformActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { companyTransaction } from "@/server/platform/company-access";
import { respondPlatformError } from "@/server/platform/platform-api";

const term = z.string().trim().min(1).max(254).optional();
const input = z.object({ name: term, schoolCode: term, slug: term, udise: term, email: term, phone: term,
  registrationNumber: term, addressLine1: term }).strict();

export async function POST(request: Request) {
  const actor = await getVerifiedPlatformActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Sign in to review school matches.", 401);
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return errorResponse("INVALID_INPUT", "Check the school identifiers.", 400);
  try {
    return successResponse(await companyTransaction(actor, "platform.schools.create", (tx) =>
      tx.$queryRaw<Array<{ id: string; name: string; code: string; match: string }>>`
        SELECT * FROM public.company_school_duplicates(${JSON.stringify(parsed.data)}::jsonb)
      `));
  } catch (error) {
    return respondPlatformError(error);
  }
}
