import "server-only";
import { headers } from "next/headers";
import { randomUUID } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizeSchoolPermissionInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import { demoSchoolConfigs } from "@arclivo/website-builder/templates";
import { getVerifiedSchoolActor } from "@/server/authorization-context";
import { resolvePublicDomain } from "@/server/public-domain.service";

export class CmsServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = "CmsServiceError";
  }
}

export async function runSchoolCmsTransaction<T>(
  requiredPermission: string,
  fn: (
    tx: Prisma.TransactionClient,
      ctx: { schoolId: string; userId: string; membershipId: string; actor: VerifiedSchoolActor; branchScopeId?: string },
  ) => Promise<T>,
): Promise<T> {
  const actor = await getVerifiedSchoolActor();
  if (!actor || !actor.schoolId || !actor.membershipId) {
    throw new CmsServiceError("Authenticated school session required.", 401, "UNAUTHENTICATED");
  }

  return withTenantTransaction(
    getPrismaClient(),
    {
      schoolId: actor.schoolId,
      actorId: actor.userId,
      actorMembershipId: actor.membershipId,
      requestId: randomUUID(),
    },
    async (tx) => {
      const decision = await authorizeSchoolPermissionInTransaction(tx, {
        actor,
        permission: requiredPermission,
      });
      if (!decision.allowed) {
        throw new CmsServiceError(
          `Missing permission: ${requiredPermission}`,
          403,
          "FORBIDDEN",
        );
      }
      await tx.$executeRaw`SELECT set_config('app.current_user_id', ${actor.userId}::text, true)`;
      const branchScopeId = decision.scope === "BRANCH" && actor.branchMembershipId
        ? (await tx.branchMembership.findFirst({
            where: {
              id: actor.branchMembershipId,
              membershipId: actor.membershipId,
              schoolId: actor.schoolId,
              isActive: true,
            },
            select: { branchId: true },
          }))?.branchId
        : undefined;
      return fn(tx, {
        schoolId: actor.schoolId!,
        userId: actor.userId,
        membershipId: actor.membershipId!,
        actor,
        ...(branchScopeId ? { branchScopeId } : {}),
      });
    },
  );
}

export async function resolveVerifiedPublicSchoolContext(): Promise<{
  schoolId: string;
  schoolName: string;
  schoolSlug: string;
  hostname: string;
} | null> {
  const requestHeaders = await headers();
  const hostname =
    requestHeaders.get("x-arclivo-public-hostname") ??
    (requestHeaders.get("host") ?? "").split(":")[0]?.toLowerCase() ??
    "";
  if (!hostname) return null;

  const mapping = await resolvePublicDomain(hostname);
  if (mapping) {
    if (mapping.schoolStatus === "SUSPENDED") return null;
    return {
      schoolId: mapping.schoolId,
      schoolName: mapping.schoolName,
      schoolSlug: mapping.schoolSlug,
      hostname: mapping.hostname,
    };
  }

  if (process.env.NODE_ENV === "development" && hostname.endsWith(".arclivo.test")) {
    const devMatch = demoSchoolConfigs.find((d) => d.reservedTestHostname === hostname);
    if (devMatch) {
      return {
        schoolId: devMatch.schoolId,
        schoolName: devMatch.name,
        schoolSlug: devMatch.slug,
        hostname,
      };
    }
  }

  return null;
}
