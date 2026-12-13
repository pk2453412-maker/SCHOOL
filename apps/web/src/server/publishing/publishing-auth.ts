import "server-only";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction, withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizePlatformPermissionInTransaction,
  authorizeSchoolPermissionInTransaction,
} from "@arclivo/permissions/server";
import { demoSchoolConfigs } from "@arclivo/website-builder/templates";
import { getVerifiedPlatformActor, getVerifiedSchoolActor } from "@/server/authorization-context";

export class WebsitePublishingError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "WebsitePublishingError";
  }
}

export interface AuthorizedWebsiteContext {
  scope: "SCHOOL" | "PLATFORM";
  schoolId: string;
  websiteId: string;
  actorId: string;
  membershipId: string;
}

export async function runAuthorizedWebsiteTx<T>(
  websiteId: string,
  permissions: { schoolPermission: string; platformPermission: string },
  fn: (tx: Prisma.TransactionClient, ctx: AuthorizedWebsiteContext) => Promise<T>,
): Promise<T> {
  if (!z.uuid().safeParse(websiteId).success) {
    throw new WebsitePublishingError("Invalid website identifier.", 400, "INVALID_INPUT");
  }

  const schoolActor = await getVerifiedSchoolActor();
  if (schoolActor?.schoolId && schoolActor.membershipId) {
    return withTenantTransaction(
      getPrismaClient(),
      {
        schoolId: schoolActor.schoolId,
        actorId: schoolActor.userId,
        actorMembershipId: schoolActor.membershipId,
        requestId: randomUUID(),
      },
      async (tx) => {
        const decision = await authorizeSchoolPermissionInTransaction(tx, {
          actor: schoolActor,
          permission: permissions.schoolPermission,
        });
        if (!decision.allowed) {
          throw new WebsitePublishingError(
            `Action requires permission: ${permissions.schoolPermission}`,
            403,
            "FORBIDDEN",
          );
        }
        const website = await tx.website.findFirst({
          where: { id: websiteId, schoolId: schoolActor.schoolId! },
          select: { id: true, schoolId: true },
        });
        if (!website) {
          throw new WebsitePublishingError("Website not found for verified school.", 404, "NOT_FOUND");
        }
        return fn(tx, {
          scope: "SCHOOL",
          schoolId: website.schoolId,
          websiteId: website.id,
          actorId: schoolActor.userId,
          membershipId: schoolActor.membershipId!,
        });
      },
    );
  }

  const platformActor = await getVerifiedPlatformActor();
  if (platformActor?.platformMembershipId) {
    return withPlatformTransaction(
      getPrismaClient(),
      {
        userId: platformActor.userId,
        platformMembershipId: platformActor.platformMembershipId,
        requestId: randomUUID(),
      },
      async (tx) => {
        const decision = await authorizePlatformPermissionInTransaction(tx, {
          actor: platformActor,
          permission: permissions.platformPermission,
        });
        if (!decision.allowed || decision.scope !== "PLATFORM") {
          throw new WebsitePublishingError(
            `Platform action requires permission: ${permissions.platformPermission}`,
            403,
            "FORBIDDEN",
          );
        }
        const website = await tx.website.findUnique({
          where: { id: websiteId },
          select: { id: true, schoolId: true },
        });
        if (!website) {
          throw new WebsitePublishingError("Website not found.", 404, "NOT_FOUND");
        }

        // Check unrestricted platform admin vs assigned designer scoping
        const unrestricted = await authorizePlatformPermissionInTransaction(tx, {
          actor: platformActor,
          permission: "platform.websites.assign_designer",
        });
        if (!(unrestricted.allowed && unrestricted.scope === "PLATFORM")) {
          const assignment = await tx.websiteDesignerAssignment.findFirst({
            where: {
              websiteId: website.id,
              platformMembershipId: platformActor.platformMembershipId!,
              isActive: true,
              revokedAt: null,
            },
            select: { id: true },
          });
          if (!assignment) {
            throw new WebsitePublishingError(
              "Assigned designer scope restricts access to assigned school websites only.",
              403,
              "DESIGNER_NOT_ASSIGNED",
            );
          }
        }

        return fn(tx, {
          scope: "PLATFORM",
          schoolId: website.schoolId,
          websiteId: website.id,
          actorId: platformActor.userId,
          membershipId: platformActor.platformMembershipId!,
        });
      },
    );
  }

  throw new WebsitePublishingError("Authentication required.", 401, "UNAUTHENTICATED");
}

export async function runAuthorizedPlatformPublishingTx<T>(
  platformPermission: string,
  fn: (tx: Prisma.TransactionClient, actorId: string) => Promise<T>,
): Promise<T> {
  const actor = await getVerifiedPlatformActor();
  if (!actor?.platformMembershipId) {
    throw new WebsitePublishingError("Platform authentication required.", 401, "UNAUTHENTICATED");
  }
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId, requestId: randomUUID() },
    async (tx) => {
      const decision = await authorizePlatformPermissionInTransaction(tx, {
        actor,
        permission: platformPermission,
      });
      if (!decision.allowed || decision.scope !== "PLATFORM") {
        throw new WebsitePublishingError(`Missing platform permission: ${platformPermission}`, 403, "FORBIDDEN");
      }
      return fn(tx, actor.userId);
    },
  );
}

export function isWebsitePublishingPermittedForSchool(schoolSlug: string): boolean {
  if (process.env.WEBSITE_PUBLISHING_ENABLED === "true") return true;
  if (process.env.NODE_ENV !== "production") {
    return demoSchoolConfigs.some((d) => d.slug === schoolSlug);
  }
  return false;
}

export function isScheduledPublishingEnabledForSchool(schoolSlug: string): boolean {
  if (process.env.WEBSITE_SCHEDULED_PUBLISHING_ENABLED === "true") return true;
  if (process.env.NODE_ENV !== "production") {
    return demoSchoolConfigs.some((d) => d.slug === schoolSlug);
  }
  return false;
}

export function handleWebsitePublishingError(error: unknown): NextResponse {
  if (error instanceof WebsitePublishingError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) } },
      { status: error.status },
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: error.issues[0]?.message ?? "Invalid request payload" } },
      { status: 400 },
    );
  }
  console.error("Website publishing error:", error instanceof Error ? error.message : "unknown");
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "Website publication service encountered an error." } },
    { status: 500 },
  );
}
