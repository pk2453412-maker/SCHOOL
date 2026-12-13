import { type NextRequest } from "next/server";
import { z } from "zod";
import { errorResponse, successResponse } from "@/server/api-response";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { handleSchoolApiError } from "@/server/school/api-route-helper";
import { toggleFavoriteNavigationModule } from "@/server/workspace/workspace.service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const actor = await getVerifiedSchoolActor();
  if (!actor) return errorResponse("UNAUTHENTICATED", "Authentication required.", 401);
  const parsed = z.object({ moduleKey: z.string().trim().min(2).max(80) }).strict().safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return errorResponse("INVALID_INPUT", "Invalid module key.", 400);
  try {
    return successResponse(await toggleFavoriteNavigationModule(actor, parsed.data.moduleKey));
  } catch (error) {
    return handleSchoolApiError(error);
  }
}
