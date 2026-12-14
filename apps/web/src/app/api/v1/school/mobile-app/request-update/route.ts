import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPrismaClient } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { errorResponse, successResponse } from "@/server/api-response";
import { resolveSchoolWorkspaceContext } from "@/server/workspace/workspace.service";

const requestSchema = z
  .object({
    requestType: z.enum(["BRANDING_CHANGE", "APPLICATION_UPDATE"]),
    summary: z.string().trim().min(5).max(500),
  })
  .strict();

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const actor = await getVerifiedSchoolActor();
  const workspace = await resolveSchoolWorkspaceContext({ actor });
  if (!actor || workspace.status !== "READY") {
    return errorResponse("UNAUTHENTICATED", "School authentication required.", 401);
  }
  const perms = workspace.context.schoolWidePermissions;
  if (!perms.includes("school.mobile_app.request_update") && !perms.includes("school.mobile.manage")) {
    return errorResponse("FORBIDDEN", "School mobile app update request permission required.", 403);
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errorResponse("INVALID_REQUEST", parsed.error.issues[0]?.message ?? "Invalid request payload.", 400);
  }

  const event = await withTenantTransaction(
    getPrismaClient(),
    { schoolId: actor.schoolId, actorId: actor.userId, actorMembershipId: actor.membershipId },
    async (tx) => {
      const app = await tx.schoolApplication.findUnique({
        where: { schoolId: actor.schoolId },
        select: { id: true },
      });
      if (!app) return null;
      return tx.applicationAuditEvent.create({
        data: {
          id: randomUUID(),
          schoolId: actor.schoolId,
          applicationId: app.id,
          actorId: actor.userId,
          action:
            parsed.data.requestType === "BRANDING_CHANGE"
              ? "SCHOOL_BRANDING_CHANGE_REQUESTED"
              : "SCHOOL_UPDATE_REQUESTED",
          entityType: "SchoolApplication",
          entityId: app.id,
          metadata: { summary: parsed.data.summary, requestedByMembershipId: actor.membershipId },
        },
      });
    },
  );

  if (!event) {
    return errorResponse("NOT_FOUND", "No configured school mobile application found.", 404);
  }

  return successResponse({ id: event.id, action: event.action, createdAt: event.createdAt }, 201);
}
