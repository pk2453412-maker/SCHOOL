import "server-only";
import { assertSchoolStorageCapacity, getSchoolStorageSummary, readStorageCapacity } from "./storage-quota";
import { renderIssuedInvoice } from "@/server/billing/invoice-document";
import { randomUUID } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import {
  authorizeSchoolPermissionInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import { billingProfileInputSchema } from "@arclivo/billing";
import { z } from "zod";

import { SchoolBillingError } from "./school-billing-error";
import { getStorageOffers, issueStorageInvoice } from "./storage-orders";
export { SchoolBillingError };

export async function orderSchoolStorage(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.billing.view");
    await requirePermission(tx, actor, "school.billing.pay");
    return issueStorageInvoice(tx, context, input);
  });
}

async function requirePermission(
  transaction: Prisma.TransactionClient,
  actor: VerifiedSchoolActor,
  permission: string,
) {
  const decision = await authorizeSchoolPermissionInTransaction(transaction, { actor, permission });
  if (!decision.allowed) throw new SchoolBillingError("This billing action is not authorized.", 403, "FORBIDDEN");
}

function tenant(actor: VerifiedSchoolActor) {
  if (!actor.schoolId || !actor.membershipId) {
    throw new SchoolBillingError("A verified school context is required.", 403, "FORBIDDEN");
  }
  return {
    schoolId: actor.schoolId,
    actorId: actor.userId,
    actorMembershipId: actor.membershipId,
  };
}

export async function getSchoolBillingOverview(actor: VerifiedSchoolActor) {
  const context = tenant(actor);
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.billing.view");
    const [subscription, invoices, usageCounters, profile] = await Promise.all([
      tx.schoolSubscription.findFirst({
        where: {
          schoolId: context.schoolId,
          status: { in: ["TRIALING", "PENDING_PAYMENT", "ACTIVE", "PAST_DUE", "GRACE_PERIOD", "SUSPENDED", "EXPIRED", "CANCELLED"] },
        },
        orderBy: { createdAt: "desc" },
      }),
      tx.billingInvoice.findMany({
        where: { schoolId: context.schoolId, status: { not: "DRAFT" } },
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { items: true },
      }),
      tx.usageCounter.findMany({
        where: { schoolId: context.schoolId },
        orderBy: { resourceKey: "asc" },
      }),
      tx.schoolBillingProfile.findUnique({ where: { schoolId: context.schoolId } }),
    ]);
    const storage = await getSchoolStorageSummary(tx, context.schoolId);
    const storageOffers = subscription?.status === "ACTIVE" && storage.eligible && storage.limitBytes != null
      ? await getStorageOffers(tx, context.schoolId, subscription.currency)
      : [];
    return { subscription, invoices, usageCounters, profile, storage, storageOffers };
  });
}

export async function updateSchoolBillingProfile(actor: VerifiedSchoolActor, input: unknown) {
  const context = tenant(actor);
  const parsed = billingProfileInputSchema.safeParse(input);
  if (!parsed.success) throw new SchoolBillingError("The billing profile is invalid.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.billing.manage_profile");
    return tx.schoolBillingProfile.upsert({
      where: { schoolId: context.schoolId },
      create: { ...parsed.data, schoolId: context.schoolId },
      update: parsed.data,
    });
  });
}

export async function reserveSchoolUsage(
  actor: VerifiedSchoolActor,
  input: unknown,
) {
  const context = tenant(actor);
  const parsed = z.object({
    resourceKey: z.enum([
      "activeStudents","teachers","staff","branches","storageBytes","websites",
      "websitePages","customDomains","customRoles","notificationCredits",
    ]),
    amount: z.string().regex(/^[1-9]\d{0,18}$/),
  }).strict().safeParse(input);
  if (!parsed.success) throw new SchoolBillingError("The usage reservation is invalid.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.billing.view");
    await tx.$executeRaw`
      SELECT pg_advisory_xact_lock(
        hashtext(${context.schoolId}),
        hashtext(${parsed.data.resourceKey})
      )
    `;
    const subscription = await tx.schoolSubscription.findFirst({
      where: {
        schoolId: context.schoolId,
        status: { in: ["TRIALING","PENDING_PAYMENT","ACTIVE","PAST_DUE","GRACE_PERIOD"] },
      },
      orderBy: { createdAt: "desc" },
      include: { planVersion: true },
    });
    if (!subscription) throw new SchoolBillingError("Usage limits require an active or trial subscription.", 409, "CONFLICT");
    const planConfiguration = z.object({
      limits: z.record(z.string(), z.string().nullable()),
    }).passthrough().parse(subscription.planVersion.configuration);
    const configuredLimit = parsed.data.resourceKey === "storageBytes"
      ? (await readStorageCapacity(tx, context.schoolId)).limitBytes
      : planConfiguration.limits[parsed.data.resourceKey];
    if (configuredLimit === undefined) throw new SchoolBillingError("Usage for this resource is unknown.", 409, "USAGE_UNKNOWN");
    const amount = BigInt(parsed.data.amount);
    if (configuredLimit === null) {
      throw new SchoolBillingError("Unlimited usage reservations are unavailable; explicit accounting is required.", 501, "NOT_IMPLEMENTED");
    }
    const limit = BigInt(configuredLimit);
    const counter = await tx.usageCounter.findUnique({
      where: { schoolId_resourceKey: { schoolId: context.schoolId, resourceKey: parsed.data.resourceKey } },
    });
    const used = BigInt(counter?.usedValue ?? "0");
    const reserved = BigInt(counter?.reservedValue ?? "0");
    if (parsed.data.resourceKey === "storageBytes") {
      await assertSchoolStorageCapacity(tx, context.schoolId, amount, SchoolBillingError);
    } else if (used + reserved + amount > limit) {
      throw new SchoolBillingError("Usage limit reached.", 409, "LIMIT_REACHED");
    }
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const reservation = await tx.usageReservation.create({
      data: {
        id: randomUUID(),
        schoolId: context.schoolId,
        resourceKey: parsed.data.resourceKey,
        amount: parsed.data.amount,
        status: "RESERVED",
        expiresAt,
      },
    });
    await tx.usageCounter.upsert({
      where: { schoolId_resourceKey: { schoolId: context.schoolId, resourceKey: parsed.data.resourceKey } },
      create: {
        id: randomUUID(),
        schoolId: context.schoolId,
        resourceKey: parsed.data.resourceKey,
        usedValue: "0",
        reservedValue: amount.toString(),
        observedAt: new Date(),
      },
      update: {
        reservedValue: (reserved + amount).toString(),
        observedAt: new Date(),
      },
    });
    return reservation;
  });
}

export async function resolveSchoolUsageReservation(
  actor: VerifiedSchoolActor,
  reservationId: string,
  action: "COMMIT" | "RELEASE",
) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(reservationId).success) {
    throw new SchoolBillingError("The reservation identifier is invalid.", 400, "INVALID_INPUT");
  }
  return withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.billing.view");
    const reservation = await tx.usageReservation.findUnique({ where: { id: reservationId } });
    if (!reservation || reservation.schoolId !== context.schoolId) {
      throw new SchoolBillingError("Usage reservation not found.", 404, "NOT_FOUND");
    }
    if (reservation.status !== "RESERVED") {
      throw new SchoolBillingError("Usage reservation is already resolved.", 409, "CONFLICT");
    }
    const amount = BigInt(reservation.amount);
    const counter = await tx.usageCounter.findUnique({
      where: { schoolId_resourceKey: {
        schoolId: context.schoolId,
        resourceKey: reservation.resourceKey,
      } },
    });
    if (!counter) throw new SchoolBillingError("Usage counter unavailable.", 409, "USAGE_UNKNOWN");
    const reserved = BigInt(counter.reservedValue);
    if (amount > reserved) throw new SchoolBillingError("Usage reservation exceeds tracked reservations.", 409, "CONFLICT");
    const nextReserved = reserved - amount;
    if (action === "COMMIT") {
      await tx.usageCounter.update({
        where: { id: counter.id },
        data: {
          usedValue: (BigInt(counter.usedValue) + amount).toString(),
          reservedValue: nextReserved.toString(),
          observedAt: new Date(),
        },
      });
    } else {
      await tx.usageCounter.update({
        where: { id: counter.id },
        data: { reservedValue: nextReserved.toString(), observedAt: new Date() },
      });
    }
    return tx.usageReservation.update({
      where: { id: reservation.id },
      data: {
        status: action === "COMMIT" ? "COMMITTED" : "RELEASED",
        resolvedAt: new Date(),
      },
    });
  });
}

export async function getSchoolInvoicePdf(actor: VerifiedSchoolActor, invoiceId: string) {
  const context = tenant(actor);
  if (!z.uuid().safeParse(invoiceId).success) throw new SchoolBillingError("Invalid invoice.", 400, "INVALID_INPUT");
  const result = await withTenantTransaction(getPrismaClient(), context, async (tx) => {
    await requirePermission(tx, actor, "school.billing.view");
    const invoice = await tx.billingInvoice.findFirst({ where: { id: invoiceId, schoolId: context.schoolId },
      include: { items: { orderBy: { id: "asc" } }, school: { select: { name: true } } } });
    if (!invoice?.issueDate || invoice.status === "DRAFT") throw new SchoolBillingError("Issued invoice not found.", 404, "NOT_FOUND");
    return { ...invoice, issueDate: invoice.issueDate };
  });
  return { number: result.invoiceNumber, bytes: await renderIssuedInvoice(result, result.school.name) };
}
