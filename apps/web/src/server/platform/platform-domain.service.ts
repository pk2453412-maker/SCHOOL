import "server-only";
import { randomUUID } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import {
  authorizePlatformPermissionInTransaction,
  type VerifiedPlatformActor,
} from "@arclivo/permissions/server";
import { z } from "zod";
import { invalidatePublicDomainCache } from "@/server/public-domain.service";

export class PlatformDomainError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "PlatformDomainError";
  }
}

async function requirePermission(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor, permission: string) {
  const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission });
  if (!decision.allowed || decision.scope !== "PLATFORM") {
    throw new PlatformDomainError("This domain action is not authorized.", 403, "FORBIDDEN");
  }
}

function platformTransaction<Result>(actor: VerifiedPlatformActor, operation: (tx: Prisma.TransactionClient) => Promise<Result>) {
  if (!actor.platformMembershipId) throw new PlatformDomainError("A verified platform context is required.", 403, "FORBIDDEN");
  return withPlatformTransaction(
    getPrismaClient(),
    { userId: actor.userId, platformMembershipId: actor.platformMembershipId },
    operation,
  );
}

export async function activatePlatformDomain(actor: VerifiedPlatformActor, domainId: string, input: unknown) {
  if (!z.uuid().safeParse(domainId).success) throw new PlatformDomainError("Invalid domain identifier.", 400, "INVALID_INPUT");
  const parsed = z.object({ reason: z.string().trim().min(1).max(500) }).strict().safeParse(input);
  if (!parsed.success) throw new PlatformDomainError("An activation reason is required.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.domains.activate");
    const domain = await tx.domain.findUnique({ where: { id: domainId }, include: { school: { select: { id: true, status: true, slug: true } } } });
    if (!domain) throw new PlatformDomainError("Domain not found.", 404, "NOT_FOUND");
    if (domain.verificationStatus !== "VERIFIED" || domain.dnsStatus !== "CONFIGURED") {
      throw new PlatformDomainError("Domain ownership and DNS must be verified before activation.", 409, "PREREQUISITES_PENDING");
    }
    if (domain.school.status === "SUSPENDED" || domain.school.status === "ARCHIVED") {
      throw new PlatformDomainError("The associated school cannot receive public routing.", 409, "SCHOOL_UNAVAILABLE");
    }
    if (process.env.DOMAIN_PROVISIONING_ENABLED !== "true") {
      throw new PlatformDomainError("Domain provisioning is disabled.", 503, "PROVISIONING_DISABLED");
    }
    const updated = await tx.domain.update({
      where: { id: domain.id },
      data: {
        lifecycleStatus: "ACTIVE",
        routingStatus: "ACTIVE",
        isActive: true,
        activatedAt: new Date(),
        lastCheckedAt: new Date(),
        lastSuccessfulCheckAt: new Date(),
      },
    });
    await tx.domainLifecycleEvent.create({
      data: {
        id: randomUUID(), domainId: domain.id, schoolId: domain.schoolId, actorId: actor.userId,
        action: "DOMAIN_ACTIVATED", fromStatus: domain.lifecycleStatus, toStatus: "ACTIVE",
        reason: parsed.data.reason, metadata: { hostname: domain.normalizedHostname },
      },
    });
    await writePlatformAuditEvent(tx, {
      actorId: actor.userId,
      platformMembershipId: actor.platformMembershipId!,
    }, {
      action: "domain.activated",
      entityType: "Domain",
      entityId: domain.id,
      metadata: { hostname: domain.normalizedHostname, reason: parsed.data.reason },
    });
    await invalidatePublicDomainCache(domain.normalizedHostname);
    return updated;
  });
}

export async function disablePlatformDomain(actor: VerifiedPlatformActor, domainId: string, input: unknown) {
  if (!z.uuid().safeParse(domainId).success) throw new PlatformDomainError("Invalid domain identifier.", 400, "INVALID_INPUT");
  const parsed = z.object({ reason: z.string().trim().min(1).max(500) }).strict().safeParse(input);
  if (!parsed.success) throw new PlatformDomainError("A disable reason is required.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.domains.disable");
    const domain = await tx.domain.findUnique({ where: { id: domainId } });
    if (!domain) throw new PlatformDomainError("Domain not found.", 404, "NOT_FOUND");
    const updated = await tx.domain.update({
      where: { id: domain.id },
      data: {
        lifecycleStatus: "DISABLED",
        routingStatus: "DISABLED",
        isActive: false,
        disabledAt: new Date(),
      },
    });
    await tx.domainLifecycleEvent.create({
      data: {
        id: randomUUID(), domainId: domain.id, schoolId: domain.schoolId, actorId: actor.userId,
        action: "DOMAIN_DISABLED", fromStatus: domain.lifecycleStatus, toStatus: "DISABLED",
        reason: parsed.data.reason, metadata: { hostname: domain.normalizedHostname },
      },
    });
    await writePlatformAuditEvent(tx, {
      actorId: actor.userId,
      platformMembershipId: actor.platformMembershipId!,
    }, {
      action: "domain.disabled",
      entityType: "Domain",
      entityId: domain.id,
      metadata: { hostname: domain.normalizedHostname, reason: parsed.data.reason },
    });
    await invalidatePublicDomainCache(domain.normalizedHostname);
    return updated;
  });
}

export async function disconnectPlatformDomain(actor: VerifiedPlatformActor, domainId: string, input: unknown) {
  if (!z.uuid().safeParse(domainId).success) throw new PlatformDomainError("Invalid domain identifier.", 400, "INVALID_INPUT");
  const parsed = z.object({ reason: z.string().trim().min(1).max(500) }).strict().safeParse(input);
  if (!parsed.success) throw new PlatformDomainError("A disconnect reason is required.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.domains.disconnect");
    const domain = await tx.domain.findUnique({ where: { id: domainId } });
    if (!domain) throw new PlatformDomainError("Domain not found.", 404, "NOT_FOUND");
    const updated = await tx.domain.update({
      where: { id: domain.id },
      data: {
        lifecycleStatus: "DISABLED",
        routingStatus: "DISABLED",
        isActive: false,
        isPrimary: false,
        disabledAt: new Date(),
        archivedAt: new Date(),
      },
    });
    await tx.domainLifecycleEvent.create({
      data: {
        id: randomUUID(), domainId: domain.id, schoolId: domain.schoolId, actorId: actor.userId,
        action: "DOMAIN_DISCONNECTED", fromStatus: domain.lifecycleStatus, toStatus: "DISABLED",
        reason: parsed.data.reason, metadata: { hostname: domain.normalizedHostname },
      },
    });
    await writePlatformAuditEvent(tx, {
      actorId: actor.userId,
      platformMembershipId: actor.platformMembershipId!,
    }, {
      action: "domain.disconnected",
      entityType: "Domain",
      entityId: domain.id,
      metadata: { hostname: domain.normalizedHostname, reason: parsed.data.reason },
    });
    await invalidatePublicDomainCache(domain.normalizedHostname);
    return updated;
  });
}
