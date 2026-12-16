import "server-only";
import { randomUUID } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import {
  createPlanInputSchema,
  createPlanVersionInputSchema,
} from "@arclivo/billing";
import { z } from "zod";

const pageInputSchema = z.object({
  page: z.coerce.number().int().min(0).max(10_000).default(0),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
}).strict();

export class PlatformBillingCatalogError extends Error {
  readonly status: number;
  readonly code: "FORBIDDEN" | "INVALID_INPUT" | "NOT_FOUND" | "CONFLICT";

  constructor(
    message: string,
    code: "FORBIDDEN" | "INVALID_INPUT" | "NOT_FOUND" | "CONFLICT",
  ) {
    super(message);
    this.name = "PlatformBillingCatalogError";
    this.code = code;
    this.status = code === "FORBIDDEN" ? 403 : code === "NOT_FOUND" ? 404 : code === "CONFLICT" ? 409 : 400;
  }
}

async function requirePlatformPermission(
  transaction: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  permission: string,
): Promise<void> {
  const decision = await authorizePlatformPermissionInTransaction(transaction, {
    actor,
    permission,
  });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    throw new PlatformBillingCatalogError("This billing catalog action is not authorized.", "FORBIDDEN");
  }
}

function platformTransaction<Result>(
  actor: VerifiedPlatformActor,
  operation: (transaction: Prisma.TransactionClient) => Promise<Result>,
  options?: { maxWait?: number; timeout?: number },
): Promise<Result> {
  const platformMembershipId = getPlatformMembershipId(actor);
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId },
    operation,
    options,
  );
}

function getPlatformMembershipId(actor: VerifiedPlatformActor): string {
  if (!actor.platformMembershipId) {
    throw new PlatformBillingCatalogError("A verified platform context is required.", "FORBIDDEN");
  }
  return actor.platformMembershipId;
}

function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown, message: string): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new PlatformBillingCatalogError(message, "INVALID_INPUT");
  }
  return result.data;
}

async function assertRegisteredFeatures(
  transaction: Prisma.TransactionClient,
  features: readonly string[],
): Promise<void> {
  if (features.length === 0) return;
  const registered = await transaction.featureDefinition.findMany({
    where: { key: { in: [...features] } },
    select: { key: true },
  });
  if (registered.length !== features.length) {
    throw new PlatformBillingCatalogError(
      "A plan references a feature that is not in the platform feature registry.",
      "INVALID_INPUT",
    );
  }
}

export async function getPlatformBillingPlans(
  actor: VerifiedPlatformActor,
  input: unknown = {},
) {
  const page = parseOrThrow(pageInputSchema, input, "The billing plan filters are invalid.");
  return platformTransaction(actor, async (transaction) => {
    await requirePlatformPermission(transaction, actor, "platform.billing.plans.view");
    const [total, items] = await Promise.all([
      transaction.subscriptionPlan.count(),
      transaction.subscriptionPlan.findMany({
        orderBy: [{ displayOrder: "asc" }, { code: "asc" }],
        skip: page.page * page.pageSize,
        take: page.pageSize,
        include: {
          activeVersion: true,
          versions: {
            orderBy: { version: "desc" },
            take: 5,
          },
        },
      }),
    ]);
    return { items, total, page: page.page, pageSize: page.pageSize };
  }, { maxWait: 15_000, timeout: 30_000 });
}

export async function createPlatformBillingPlan(
  actor: VerifiedPlatformActor,
  input: unknown,
) {
  const parsed = parseOrThrow(createPlanInputSchema, input, "The billing plan configuration is invalid.");
  const platformMembershipId = getPlatformMembershipId(actor);
  return platformTransaction(actor, async (transaction) => {
    await requirePlatformPermission(transaction, actor, "platform.billing.plans.create");
    if (parsed.publish) {
      await requirePlatformPermission(transaction, actor, "platform.billing.plans.publish");
    }
    await assertRegisteredFeatures(transaction, parsed.configuration.features);

    const duplicate = await transaction.subscriptionPlan.findUnique({
      where: { code: parsed.code },
      select: { id: true },
    });
    if (duplicate) {
      throw new PlatformBillingCatalogError("A plan already uses this code.", "CONFLICT");
    }

    const now = new Date();
    const planId = randomUUID();
    const versionId = randomUUID();
    const plan = await transaction.subscriptionPlan.create({
      data: {
        id: planId,
        code: parsed.code,
        status: "DRAFT",
        displayOrder: parsed.displayOrder,
        isRecommended: parsed.isRecommended,
      },
    });
    const version = await transaction.planVersion.create({
      data: {
        id: versionId,
        planId,
        version: 1,
        effectiveFrom: now,
        configuration: parsed.configuration,
      },
    });
    const savedPlan = parsed.publish
      ? await transaction.subscriptionPlan.update({
          where: { id: planId },
          data: { activeVersionId: versionId, status: "ACTIVE" },
        })
      : plan;
    await writePlatformAuditEvent(transaction, {
      actorId: actor.userId,
      platformMembershipId,
    }, {
      action: parsed.publish ? "billing.plan.created_and_published" : "billing.plan.created",
      entityType: "SubscriptionPlan",
      entityId: savedPlan.id,
      metadata: { planCode: plan.code, version: version.version },
    });
    return { ...savedPlan, activeVersion: parsed.publish ? version : null, versions: [version] };
  });
}

export async function createPlatformBillingPlanVersion(
  actor: VerifiedPlatformActor,
  planId: string,
  input: unknown,
) {
  if (!z.uuid().safeParse(planId).success) {
    throw new PlatformBillingCatalogError("The plan identifier is invalid.", "INVALID_INPUT");
  }
  const parsed = parseOrThrow(createPlanVersionInputSchema, input, "The plan version configuration is invalid.");
  const effectiveFrom = new Date(parsed.effectiveFrom);
  if (effectiveFrom.getTime() > Date.now()) {
    throw new PlatformBillingCatalogError("Future-dated publication is unavailable until scheduled activation is implemented.", "INVALID_INPUT");
  }
  const platformMembershipId = getPlatformMembershipId(actor);

  return platformTransaction(actor, async (transaction) => {
    await requirePlatformPermission(transaction, actor, "platform.billing.plans.create");
    if (parsed.publish) {
      await requirePlatformPermission(transaction, actor, "platform.billing.plans.publish");
    }

    const lockedPlans = await transaction.$queryRaw<Array<{ id: string }>>`
      SELECT "id" FROM "subscription_plans" WHERE "id" = ${planId}::uuid FOR UPDATE
    `;
    if (!lockedPlans[0]) {
      throw new PlatformBillingCatalogError("The billing plan was not found.", "NOT_FOUND");
    }
    const plan = await transaction.subscriptionPlan.findUnique({
      where: { id: planId },
      select: { id: true, code: true, status: true },
    });
    if (!plan || plan.status === "ARCHIVED") {
      throw new PlatformBillingCatalogError("The billing plan cannot be changed.", "CONFLICT");
    }
    await assertRegisteredFeatures(transaction, parsed.configuration.features);

    const latestVersion = await transaction.planVersion.findFirst({
      where: { planId },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    const versionNumber = (latestVersion?.version ?? 0) + 1;
    const version = await transaction.planVersion.create({
      data: {
        id: randomUUID(),
        planId,
        version: versionNumber,
        effectiveFrom,
        configuration: parsed.configuration,
      },
    });
    const updatedPlan = parsed.publish
      ? await transaction.subscriptionPlan.update({
          where: { id: planId },
          data: { activeVersionId: version.id, status: "ACTIVE" },
        })
      : plan;

    await writePlatformAuditEvent(transaction, {
      actorId: actor.userId,
      platformMembershipId,
    }, {
      action: parsed.publish ? "billing.plan.version_published" : "billing.plan.version_created",
      entityType: "SubscriptionPlan",
      entityId: plan.id,
      metadata: { planCode: plan.code, version: version.version },
    });
    return { ...updatedPlan, activeVersion: parsed.publish ? version : undefined, createdVersion: version };
  });
}
