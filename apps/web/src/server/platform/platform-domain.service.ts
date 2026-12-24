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
import {
  assertNotReservedPlatformHostname,
  checkDomainCapacity,
  createOwnershipChallenge,
  domainConnectInputSchema,
  resolveApprovedARecords,
  resolveOwnershipTxt,
  verifyOwnershipChallengeToken,
} from "@arclivo/domains";
import { invalidatePublicDomainCache } from "@/server/public-domain.service";
import { getWebsiteEntitlementsInTransaction } from "@/server/school/website-entitlements";

export class PlatformDomainError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "PlatformDomainError";
  }
}

const platformDomainConnectInputSchema = domainConnectInputSchema.extend({ schoolId: z.uuid() });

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

function reservedPlatformHostnames() {
  return [
    process.env.PLATFORM_MARKETING_DOMAIN,
    process.env.PLATFORM_ADMIN_DOMAIN,
    process.env.PORTAL_DOMAIN,
    process.env.API_DOMAIN,
    process.env.TENANT_BASE_DOMAIN,
  ].filter((hostname): hostname is string => Boolean(hostname));
}

export async function listPlatformDomainSchools(actor: VerifiedPlatformActor, search?: string) {
  const query = search?.trim().slice(0, 120);
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.domains.create");
    return tx.school.findMany({
      where: {
        status: { notIn: ["SUSPENDED", "ARCHIVED"] },
        ...(query ? {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { slug: { contains: query, mode: "insensitive" } },
            { schoolCode: { contains: query, mode: "insensitive" } },
          ],
        } : {}),
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: 100,
      select: { id: true, name: true, slug: true, schoolCode: true, status: true },
    });
  });
}

export async function connectPlatformDomain(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = platformDomainConnectInputSchema.safeParse(input);
  if (!parsed.success) throw new PlatformDomainError("The domain connection input is invalid.", 400, "INVALID_INPUT");
  let hostname: string;
  try {
    hostname = assertNotReservedPlatformHostname(parsed.data.hostname, reservedPlatformHostnames());
  } catch (error) {
    throw new PlatformDomainError(error instanceof Error ? error.message : "This hostname cannot be connected.", 400, "INVALID_HOSTNAME");
  }

  const result = await platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.domains.create");
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${parsed.data.schoolId}), hashtext('domains'))`;
    const school = await tx.school.findUnique({ where: { id: parsed.data.schoolId }, select: { id: true, status: true } });
    if (!school) throw new PlatformDomainError("School not found.", 404, "SCHOOL_NOT_FOUND");
    if (school.status === "SUSPENDED" || school.status === "ARCHIVED") {
      throw new PlatformDomainError("A suspended or archived school cannot receive a custom domain.", 409, "SCHOOL_UNAVAILABLE");
    }
    const entitlements = await getWebsiteEntitlementsInTransaction(tx, school.id);
    if (!entitlements.customDomainsEnabled) {
      throw new PlatformDomainError("The school's current subscription does not include custom domains.", 409, "ENTITLEMENT_UNAVAILABLE");
    }
    const subscription = await tx.schoolSubscription.findFirst({
      where: { schoolId: school.id, status: { in: ["TRIALING", "ACTIVE", "PAST_DUE", "GRACE_PERIOD"] } },
      orderBy: { createdAt: "desc" },
      include: { planVersion: { select: { configuration: true } } },
    });
    if (!subscription) throw new PlatformDomainError("Custom domains require an eligible subscription.", 409, "ENTITLEMENT_UNAVAILABLE");
    const config = z.object({ limits: z.record(z.string(), z.string().nullable()).optional() }).passthrough().safeParse(subscription.planVersion.configuration);
    const configured = config.success ? config.data.limits?.customDomains : undefined;
    if (configured === undefined || configured !== null && !/^\d+$/.test(configured)) {
      throw new PlatformDomainError("Custom-domain usage is unknown for this subscription.", 409, "USAGE_UNKNOWN");
    }
    const counts = await tx.domain.groupBy({
      by: ["lifecycleStatus"],
      where: { schoolId: school.id, type: "CUSTOM", archivedAt: null },
      _count: { _all: true },
    });
    const activeCount = BigInt(counts.find((row) => row.lifecycleStatus === "ACTIVE")?._count._all ?? 0);
    const pendingCount = BigInt(counts.filter((row) => row.lifecycleStatus === "PENDING").reduce((sum, row) => sum + row._count._all, 0));
    const capacity = configured === null
      ? { allowed: true as const }
      : checkDomainCapacity({ limit: { kind: "LIMITED", value: BigInt(configured) }, activeCount, pendingCount, requested: 1n });
    if (!capacity.allowed) throw new PlatformDomainError("Custom-domain limit reached for this school.", 409, "LIMIT_REACHED");

    if (await tx.domain.findUnique({ where: { hostname }, select: { id: true } })) {
      throw new PlatformDomainError("Hostname is already registered or quarantined.", 409, "DOMAIN_CONFLICT");
    }
    const challenge = createOwnershipChallenge(hostname, process.env.DOMAIN_VERIFICATION_TTL_MINUTES ? Number(process.env.DOMAIN_VERIFICATION_TTL_MINUTES) : 1440);
    const domain = await tx.domain.create({
      data: {
        id: randomUUID(), schoolId: school.id, hostname, normalizedHostname: hostname, type: "CUSTOM",
        verificationStatus: "PENDING", verificationTokenHash: challenge.tokenHash,
        lifecycleStatus: "PENDING", dnsStatus: "UNKNOWN", certificateStatus: "NOT_REQUESTED",
        routingStatus: "DISABLED", isPrimary: false, redirectToPrimary: parsed.data.redirectToPrimary,
      },
    });
    await tx.domainVerificationChallenge.updateMany({ where: { domainId: domain.id, status: "PENDING" }, data: { status: "REVOKED" } });
    await tx.domainVerificationChallenge.create({
      data: {
        id: randomUUID(), domainId: domain.id, schoolId: school.id, hostname,
        recordName: challenge.recordName, tokenHash: challenge.tokenHash, status: "PENDING",
        expiresAt: new Date(Date.now() + challenge.expiresInMinutes * 60_000),
      },
    });
    await tx.domainLifecycleEvent.create({
      data: {
        id: randomUUID(), domainId: domain.id, schoolId: school.id, actorId: actor.userId,
        action: "DOMAIN_CONNECTED", fromStatus: null, toStatus: "PENDING",
        reason: "Platform administrator created a custom-domain verification challenge", metadata: { hostname },
      },
    });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "domain.connected", entityType: "Domain", entityId: domain.id,
      metadata: { schoolId: school.id, hostname, verificationStatus: "PENDING" },
    });
    return {
      domain,
      challenge: { recordName: challenge.recordName, recordValue: challenge.recordValue, expiresInMinutes: challenge.expiresInMinutes },
    };
  });
  await invalidatePublicDomainCache(hostname);
  return result;
}

export async function regeneratePlatformDomainChallenge(actor: VerifiedPlatformActor, domainId: string) {
  if (!z.uuid().safeParse(domainId).success) throw new PlatformDomainError("Invalid domain identifier.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.domains.verify");
    const domain = await tx.domain.findUnique({ where: { id: domainId } });
    if (!domain) throw new PlatformDomainError("Domain not found.", 404, "NOT_FOUND");
    if (domain.verificationStatus === "VERIFIED") throw new PlatformDomainError("Verified domains do not need a new ownership challenge.", 409, "CONFLICT");
    await tx.domainVerificationChallenge.updateMany({ where: { domainId, status: "PENDING" }, data: { status: "REVOKED" } });
    const challenge = createOwnershipChallenge(domain.normalizedHostname, process.env.DOMAIN_VERIFICATION_TTL_MINUTES ? Number(process.env.DOMAIN_VERIFICATION_TTL_MINUTES) : 1440);
    await tx.domain.update({ where: { id: domain.id }, data: { verificationTokenHash: challenge.tokenHash, verificationStatus: "PENDING" } });
    await tx.domainVerificationChallenge.create({
      data: {
        id: randomUUID(), domainId, schoolId: domain.schoolId, hostname: domain.normalizedHostname,
        recordName: challenge.recordName, tokenHash: challenge.tokenHash, status: "PENDING",
        expiresAt: new Date(Date.now() + challenge.expiresInMinutes * 60_000),
      },
    });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "domain.challenge_regenerated", entityType: "Domain", entityId: domain.id,
      metadata: { hostname: domain.normalizedHostname },
    });
    return { recordName: challenge.recordName, recordValue: challenge.recordValue, expiresInMinutes: challenge.expiresInMinutes };
  });
}

export async function verifyPlatformDomainOwnership(actor: VerifiedPlatformActor, domainId: string) {
  if (!z.uuid().safeParse(domainId).success) throw new PlatformDomainError("Invalid domain identifier.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.domains.verify");
    const domain = await tx.domain.findUnique({
      where: { id: domainId },
      include: { challenges: { where: { status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 1 } },
    });
    if (!domain) throw new PlatformDomainError("Domain not found.", 404, "NOT_FOUND");
    const challenge = domain.challenges[0];
    if (!challenge) throw new PlatformDomainError("No active ownership challenge exists.", 409, "CHALLENGE_MISSING");
    if (challenge.expiresAt <= new Date()) {
      await tx.domainVerificationChallenge.update({ where: { id: challenge.id }, data: { status: "EXPIRED" } });
      throw new PlatformDomainError("Ownership challenge expired; generate a new challenge.", 409, "CHALLENGE_EXPIRED");
    }
    const result = await resolveOwnershipTxt(challenge.recordName);
    const verified = result.observed.some((value) => verifyOwnershipChallengeToken(value, challenge.tokenHash));
    await tx.domainVerificationChallenge.update({
      where: { id: challenge.id },
      data: { attemptCount: { increment: 1 }, lastAttemptAt: new Date(), status: verified ? "VERIFIED" : "FAILED" },
    });
    await tx.domainDnsCheck.create({
      data: {
        id: randomUUID(), domainId, schoolId: domain.schoolId, hostname: domain.normalizedHostname,
        status: verified ? "CONFIGURED" : "PENDING", recordType: "TXT", observedValues: result.observed,
        expectedValues: [challenge.recordName], diagnosticCode: verified ? "OWNERSHIP_VERIFIED" : result.status,
      },
    });
    await tx.domain.update({
      where: { id: domain.id },
      data: verified
        ? { verificationStatus: "VERIFIED", verifiedAt: new Date(), verificationTokenHash: challenge.tokenHash, dnsStatus: "PENDING", lastCheckedAt: new Date(), lastSuccessfulCheckAt: new Date() }
        : { verificationStatus: "PENDING", dnsStatus: "PENDING", lastCheckedAt: new Date() },
    });
    if (verified) {
      await tx.domainLifecycleEvent.create({
        data: { id: randomUUID(), domainId, schoolId: domain.schoolId, actorId: actor.userId, action: "OWNERSHIP_VERIFIED", fromStatus: "PENDING", toStatus: "VERIFIED" },
      });
    }
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "domain.ownership_checked", entityType: "Domain", entityId: domain.id,
      metadata: { hostname: domain.normalizedHostname, verified, resolverStatus: result.status },
    });
    return { verified, status: result.status, observed: result.observed };
  });
}

export async function checkPlatformDomainDns(actor: VerifiedPlatformActor, domainId: string) {
  if (!z.uuid().safeParse(domainId).success) throw new PlatformDomainError("Invalid domain identifier.", 400, "INVALID_INPUT");
  return platformTransaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.domains.verify");
    const domain = await tx.domain.findUnique({ where: { id: domainId } });
    if (!domain) throw new PlatformDomainError("Domain not found.", 404, "NOT_FOUND");
    if (domain.verificationStatus !== "VERIFIED") throw new PlatformDomainError("Verify ownership before DNS validation.", 409, "OWNERSHIP_PENDING");
    const approvedIpv4 = (process.env.VPS_PUBLIC_IPV4 ?? "").split(",").map((value) => value.trim()).filter(Boolean);
    if (approvedIpv4.length === 0) {
      await tx.domain.update({ where: { id: domain.id }, data: { dnsStatus: "UNAVAILABLE", lastCheckedAt: new Date() } });
      await tx.domainDnsCheck.create({
        data: { id: randomUUID(), domainId, schoolId: domain.schoolId, hostname: domain.normalizedHostname, status: "UNAVAILABLE", recordType: "A", observedValues: [], expectedValues: [], diagnosticCode: "VPS_PUBLIC_IPV4_UNCONFIGURED" },
      });
      return { status: "UNAVAILABLE", observed: [], diagnosticCode: "VPS_PUBLIC_IPV4_UNCONFIGURED" };
    }
    const result = await resolveApprovedARecords(domain.normalizedHostname, approvedIpv4);
    const dnsStatus = result.status === "SAFE" ? "CONFIGURED" : result.status === "MISSING_RECORD" ? "PENDING" : result.status === "DNS_TEMPORARY_FAILURE" ? "UNAVAILABLE" : "MISCONFIGURED";
    await tx.domainDnsCheck.create({
      data: { id: randomUUID(), domainId, schoolId: domain.schoolId, hostname: domain.normalizedHostname, status: dnsStatus, recordType: "A", observedValues: result.observed, expectedValues: approvedIpv4, diagnosticCode: result.status },
    });
    await tx.domain.update({
      where: { id: domain.id },
      data: { dnsStatus, lastCheckedAt: new Date(), ...(dnsStatus === "CONFIGURED" ? { lastSuccessfulCheckAt: new Date() } : {}) },
    });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "domain.dns_checked", entityType: "Domain", entityId: domain.id,
      metadata: { hostname: domain.normalizedHostname, status: dnsStatus, diagnosticCode: result.status },
    });
    return { status: dnsStatus, observed: result.observed, diagnosticCode: result.status };
  });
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
    if (!["ISSUED", "ACTIVE", "RENEWING", "EXPIRING"].includes(domain.certificateStatus)) {
      throw new PlatformDomainError("A provider-confirmed HTTPS certificate is required before routing can be activated.", 409, "CERTIFICATE_PENDING");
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
