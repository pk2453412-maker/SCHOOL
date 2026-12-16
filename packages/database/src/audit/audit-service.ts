import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "../../generated/client/client";
import { tenantContextSchema, type TenantContext } from "../tenant/tenant-context";
import { assertCurrentTenantContext } from "../tenant/tenant-validation";

const sensitiveMetadataKey = /(password|secret|token|credential|payment|student|staff)/i;
const metadataValueSchema = z.union([
  z.string().max(500),
  z.number().finite(),
  z.boolean(),
]);

const auditEventSchema = z
  .object({
    action: z.string().trim().min(1).max(100),
    entityType: z.string().trim().min(1).max(100),
    entityId: z.string().trim().max(128).optional(),
    metadata: z.record(z.string().max(80), metadataValueSchema).default({}),
  })
  .strict();

/**
 * Older service modules pass the tenant context and event in one object. Keep
 * that call shape working while the workspace is migrated to the explicit
 * three argument form above. The tenant id is still checked against the
 * transaction before an event is written.
 */
export function writeAuditEvent(
  transaction: Prisma.TransactionClient,
  context: TenantContext,
  input: unknown,
): Promise<void>;
export function writeAuditEvent(
  transaction: Prisma.TransactionClient,
  combined: TenantContext & {
    action: string;
    entityType: string;
    entityId?: string;
    metadata?: Record<string, string | number | boolean>;
  },
): Promise<void>;
export async function writeAuditEvent(
  transaction: Prisma.TransactionClient,
  contextOrCombined: unknown,
  input?: unknown,
): Promise<void> {
  const parsed = z
    .object({
      schoolId: z.uuid(),
      branchId: z.uuid().optional(),
      academicSessionId: z.uuid().optional(),
      requestId: z.string().optional(),
      actorId: z.uuid().optional(),
      actorMembershipId: z.uuid().optional(),
      platformMembershipId: z.uuid().optional(),
      action: z.string().optional(),
      entityType: z.string().optional(),
      entityId: z.string().optional(),
      metadata: z.record(z.string(), z.unknown()).optional(),
    })
    .passthrough()
    .parse(contextOrCombined);
  const contextCandidate = {
    schoolId: parsed.schoolId,
    ...(parsed.branchId ? { branchId: parsed.branchId } : {}),
    ...(parsed.academicSessionId ? { academicSessionId: parsed.academicSessionId } : {}),
    ...(parsed.requestId ? { requestId: parsed.requestId } : {}),
    ...(parsed.actorId ? { actorId: parsed.actorId } : {}),
    ...(parsed.actorMembershipId ? { actorMembershipId: parsed.actorMembershipId } : {}),
    ...(parsed.platformMembershipId ? { platformMembershipId: parsed.platformMembershipId } : {}),
  };
  const context = tenantContextSchema.parse(input === undefined ? contextCandidate : contextOrCombined);
  const eventInput = input === undefined
    ? { action: parsed.action, entityType: parsed.entityType, entityId: parsed.entityId, metadata: parsed.metadata }
    : input;
  await assertCurrentTenantContext(transaction, context);
  const event = auditEventSchema.parse(eventInput);
  for (const key of Object.keys(event.metadata)) {
    if (sensitiveMetadataKey.test(key)) {
      throw new Error(`Sensitive audit metadata is not allowed: ${key}`);
    }
  }

  await transaction.$executeRaw`
    INSERT INTO "audit_logs" (
      "id", "school_id", "branch_id", "actor_id", "request_id",
      "action", "entity_type", "entity_id", "metadata", "created_at"
    ) VALUES (
      ${randomUUID()}::uuid,
      ${context.schoolId}::uuid,
      ${context.branchId ?? null}::uuid,
      ${context.actorId ?? null}::uuid,
      ${context.requestId ?? null},
      ${event.action},
      ${event.entityType},
      ${event.entityId ?? null},
      ${JSON.stringify(event.metadata)}::jsonb,
      CURRENT_TIMESTAMP
    )
  `;
}

export async function writePlatformAuditEvent(
  transaction: Prisma.TransactionClient,
  context: { actorId: string; platformMembershipId: string; requestId?: string },
  input: unknown,
): Promise<void> {
  const validatedContext = z.object({
    actorId: z.uuid(),
    platformMembershipId: z.uuid(),
    requestId: z.string().trim().min(1).max(128).optional(),
  }).strict().parse(context);
  const rows = await transaction.$queryRaw<Array<{
    actor_id: string | null;
    platform_membership_id: string | null;
  }>>`
    SELECT
      NULLIF(current_setting('app.current_actor_id', true), '') AS actor_id,
      NULLIF(current_setting('app.current_platform_membership_id', true), '') AS platform_membership_id
  `;
  if (
    rows[0]?.actor_id !== validatedContext.actorId ||
    rows[0]?.platform_membership_id !== validatedContext.platformMembershipId
  ) {
    throw new Error("Platform audit events require the matching platform transaction context");
  }
  const event = auditEventSchema.parse(input);
  for (const key of Object.keys(event.metadata)) {
    if (sensitiveMetadataKey.test(key)) {
      throw new Error(`Sensitive audit metadata is not allowed: ${key}`);
    }
  }
  // audit_logs is append-only for the runtime role. Prisma's create() adds a
  // RETURNING clause, which also requires SELECT and defeats that narrow grant.
  // Keep the platform transaction guard above, then issue INSERT without
  // returning the newly inserted row.
  await transaction.$executeRaw`
    INSERT INTO "audit_logs" (
      "id", "actor_id", "request_id", "action", "entity_type", "entity_id", "metadata", "created_at"
    ) VALUES (
      ${randomUUID()}::uuid,
      ${validatedContext.actorId}::uuid,
      ${validatedContext.requestId ?? null},
      ${event.action},
      ${event.entityType},
      ${event.entityId ?? null},
      ${JSON.stringify(event.metadata)}::jsonb,
      CURRENT_TIMESTAMP
    )
  `;
}
