import "server-only";
import type { Prisma, PrismaClient } from "../../generated/client/client";
import { platformContextSchema, type PlatformContext } from "./platform-context";
import { TenantAccessError } from "./tenant-errors";
import { withFileTransaction } from "./file-transaction";

export async function applyPlatformContext(
  transaction: Prisma.TransactionClient,
  context: PlatformContext,
): Promise<void> {
  const validatedContext = platformContextSchema.parse(context);
  await transaction.$queryRaw`
    SELECT
      set_config('app.current_school_id', '', true),
      set_config('app.current_branch_id', '', true),
      set_config('app.current_academic_session_id', '', true),
      set_config('app.current_actor_id', ${validatedContext.userId}, true),
      set_config('app.current_actor_membership_id', '', true),
      set_config('app.current_platform_membership_id', ${validatedContext.platformMembershipId}, true),
      set_config('app.current_platform_school_id', ${validatedContext.platformSchoolId ?? ''}, true),
      set_config('app.current_request_id', ${validatedContext.requestId ?? ''}, true)
  `;
}

export async function withPlatformTransaction<Result>(
  prisma: PrismaClient,
  context: PlatformContext,
  operation: (transaction: Prisma.TransactionClient) => Promise<Result>,
  options?: { maxWait?: number; timeout?: number },
): Promise<Result> {
  const validatedContext = platformContextSchema.parse(context);
  return withFileTransaction(prisma, async (transaction) => {
    await applyPlatformContext(transaction, validatedContext);
    const membership = await transaction.platformMembership.findFirst({
      where: {
        id: validatedContext.platformMembershipId,
        userId: validatedContext.userId,
        status: "ACTIVE",
      },
      select: { id: true, user: { select: { status: true } } },
    });
    if (!membership || membership.user.status !== "ACTIVE") {
      throw new TenantAccessError("Platform membership is inactive");
    }
    return operation(transaction);
  }, options);
}
