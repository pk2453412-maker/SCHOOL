import "server-only";
import type { Prisma } from "../../generated/client/client";
import { tenantContextSchema, type TenantContext } from "./tenant-context";
import { TenantAccessError } from "./tenant-errors";

export async function assertCurrentTenantContext(
  transaction: Prisma.TransactionClient,
  context: TenantContext,
): Promise<void> {
  const validatedContext = tenantContextSchema.parse(context);
  const rows = await transaction.$queryRaw<Array<{ school_id: string | null }>>`
    SELECT NULLIF(current_setting('app.current_school_id', true), '') AS school_id
  `;
  if (rows[0]?.school_id !== validatedContext.schoolId) {
    throw new TenantAccessError("Tenant operations require the matching transaction-local school context");
  }
}

export async function validateTenantResources(
  transaction: Prisma.TransactionClient,
  context: TenantContext,
): Promise<void> {
  await assertCurrentTenantContext(transaction, context);

  const school = await transaction.school.findUnique({
    where: { id: context.schoolId },
    select: { id: true },
  });
  if (!school) {
    throw new TenantAccessError("The requested school context is unavailable");
  }

  if (context.actorMembershipId) {
    if (!context.actorId) {
      throw new TenantAccessError("A verified actor user is required for membership-scoped operations");
    }
    const membership = await transaction.schoolMembership.findFirst({
      where: {
        id: context.actorMembershipId,
        userId: context.actorId,
        schoolId: context.schoolId,
        status: "ACTIVE",
      },
      select: { id: true },
    });
    if (!membership) {
      throw new TenantAccessError("The authenticated actor does not have an active membership in this school");
    }
  }

  if (context.platformMembershipId) {
    if (!context.actorId || context.actorMembershipId) {
      throw new TenantAccessError("A verified platform actor is required for support-scoped tenant operations");
    }
    const membership = await transaction.platformMembership.findFirst({
      where: {
        id: context.platformMembershipId,
        userId: context.actorId,
        status: "ACTIVE",
        user: { status: "ACTIVE" },
      },
      select: { id: true },
    });
    if (!membership) {
      throw new TenantAccessError("The authenticated platform membership is unavailable");
    }
  }

  if (context.branchId) {
    const branch = await transaction.branch.findFirst({
      where: { id: context.branchId, schoolId: context.schoolId, isActive: true },
      select: { id: true },
    });
    if (!branch) {
      throw new TenantAccessError("The requested branch does not belong to this school or is inactive");
    }
  }

  if (context.academicSessionId) {
    const session = await transaction.academicSession.findFirst({
      where: { id: context.academicSessionId, schoolId: context.schoolId },
      select: { id: true },
    });
    if (!session) {
      throw new TenantAccessError("The requested academic session does not belong to this school");
    }
  }
}
