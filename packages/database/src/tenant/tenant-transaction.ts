import "server-only";
import type { Prisma, PrismaClient } from "../../generated/client/client";
import { tenantContextSchema, type TenantContext } from "./tenant-context";
import { validateTenantResources } from "./tenant-validation";
import { withFileTransaction } from "./file-transaction";

export async function applyTenantContext(
  transaction: Prisma.TransactionClient,
  context: TenantContext,
): Promise<void> {
  const validatedContext = tenantContextSchema.parse(context);
  await transaction.$queryRaw`
    SELECT
      set_config('app.current_school_id', ${validatedContext.schoolId}, true),
      set_config('app.current_branch_id', ${validatedContext.branchId ?? ""}, true),
      set_config('app.current_academic_session_id', ${validatedContext.academicSessionId ?? ""}, true),
      set_config('app.current_request_id', ${validatedContext.requestId ?? ""}, true),
      set_config('app.current_actor_id', ${validatedContext.actorId ?? ""}, true),
      set_config('app.current_actor_membership_id', ${validatedContext.actorMembershipId ?? ""}, true),
      set_config('app.current_platform_membership_id', ${validatedContext.platformMembershipId ?? ""}, true)
  `;
}

export async function withTenantTransaction<Result>(
  prisma: PrismaClient,
  context: TenantContext,
  operation: (transaction: Prisma.TransactionClient) => Promise<Result>,
): Promise<Result> {
  const validatedContext = tenantContextSchema.parse(context);
  return withFileTransaction(
    prisma,
    async (transaction) => {
      await applyTenantContext(transaction, validatedContext);
      await validateTenantResources(transaction, validatedContext);
      return operation(transaction);
    },
    { maxWait: 10_000, timeout: 15_000 },
  );
}
