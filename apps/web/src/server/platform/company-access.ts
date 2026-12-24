import "server-only";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { authorizePlatformPermissionInTransaction, type VerifiedPlatformActor } from "@arclivo/permissions/server";
import { PlatformReportingError } from "./platform-reporting.service";

export async function hasCompanyPermission(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor, permission: string) {
  const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission });
  return decision.allowed && decision.scope === "PLATFORM";
}

export function companyTransaction<T>(
  actor: VerifiedPlatformActor,
  permission: string,
  operation: (tx: Prisma.TransactionClient, membershipId: string) => Promise<T>,
) {
  const membershipId = actor.platformMembershipId;
  if (!membershipId) throw new PlatformReportingError("A platform session is required.", "FORBIDDEN");
  return withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: membershipId }, async (tx) => {
    if (!await hasCompanyPermission(tx, actor, permission)) {
      throw new PlatformReportingError("This company workspace action is not authorized.", "FORBIDDEN");
    }
    return operation(tx, membershipId);
  }, { maxWait: 8000, timeout: 15000 });
}
