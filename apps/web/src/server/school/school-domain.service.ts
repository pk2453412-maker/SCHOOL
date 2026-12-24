import "server-only";
import { randomUUID } from "node:crypto";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withTenantTransaction } from "@arclivo/database/tenant";
import { writeAuditEvent } from "@arclivo/database/audit";
import {
  authorizeSchoolPermissionInTransaction,
  type VerifiedSchoolActor,
} from "@arclivo/permissions/server";
import {
  assertNotReservedPlatformHostname,
  createOwnershipChallenge,
  domainConnectInputSchema,
  normalizeHostname,
  resolveApprovedARecords,
  resolveOwnershipTxt,
  verifyOwnershipChallengeToken,
  checkDomainCapacity,
} from "@arclivo/domains";
import { z } from "zod";
import { invalidatePublicDomainCache } from "@/server/public-domain.service";
import { getWebsiteEntitlementsInTransaction } from "@/server/school/website-entitlements";

export class SchoolDomainError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "SchoolDomainError";
  }
}

function context(actor: VerifiedSchoolActor) {
  if (!actor.schoolId || !actor.membershipId) {
    throw new SchoolDomainError("A verified school context is required.", 403, "FORBIDDEN");
  }
  return {
    schoolId: actor.schoolId,
    actorId: actor.userId,
    actorMembershipId: actor.membershipId,
  };
}

async function requirePermission(
  tx: Prisma.TransactionClient,
  actor: VerifiedSchoolActor,
  permission: string,
) {
  const decision = await authorizeSchoolPermissionInTransaction(tx, { actor, permission });
  if (!decision.allowed) throw new SchoolDomainError("This domain action is not authorized.", 403, "FORBIDDEN");
}

function platformDomains() {
  const env = process.env;
  return [
    env.PLATFORM_MARKETING_DOMAIN,
    env.PLATFORM_ADMIN_DOMAIN,
    env.PORTAL_DOMAIN,
    env.API_DOMAIN,
    env.TENANT_BASE_DOMAIN,
  ].filter((value): value is string => Boolean(value));
}

export async function getSchoolDomains(actor: VerifiedSchoolActor) {
  const tenant = context(actor);
  return withTenantTransaction(getPrismaClient(), tenant, async (tx) => {
    await requirePermission(tx, actor, "school.domains.view");
    const [domains, school, subscription] = await Promise.all([
      tx.domain.findMany({
        where: { schoolId: tenant.schoolId, archivedAt: null },
        orderBy: { createdAt: "desc" },
      }),
      tx.school.findUnique({
        where: { id: tenant.schoolId },
        select: { id: true, name: true, slug: true, status: true },
      }),
      tx.schoolSubscription.findFirst({
        where: {
          schoolId: tenant.schoolId,
          status: { in: ["TRIALING", "ACTIVE", "PAST_DUE", "GRACE_PERIOD"] },
        },
        orderBy: { createdAt: "desc" },
        include: { planVersion: { select: { configuration: true } } },
      }),
    ]);
    let customDomainLimit: "UNKNOWN" | "UNLIMITED" | number = "UNKNOWN";
    if (subscription) {
      const parsed = z.object({
        limits: z.record(z.string(), z.string().nullable()).optional(),
      }).passthrough().safeParse(subscription.planVersion.configuration);
      if (parsed.success) {
        const configured = parsed.data.limits?.customDomains;
        if (configured === null) customDomainLimit = "UNLIMITED";
        else if (configured !== undefined) {
          const value = BigInt(configured);
          customDomainLimit = value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : Number.MAX_SAFE_INTEGER;
        }
      }
    }
    return { domains, school, customDomainLimit };
  });
}

export async function connectSchoolDomain(actor: VerifiedSchoolActor, input: unknown) {
  const tenant = context(actor);
  const parsed = domainConnectInputSchema.safeParse(input);
  if (!parsed.success) throw new SchoolDomainError("The domain connection input is invalid.", 400, "INVALID_INPUT");
  const hostname = assertNotReservedPlatformHostname(parsed.data.hostname, platformDomains());
  return withTenantTransaction(getPrismaClient(), tenant, async (tx) => {
    await requirePermission(tx, actor, "school.domains.connect");
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${tenant.schoolId}), hashtext('domains'))`;

    const entitlements = await getWebsiteEntitlementsInTransaction(tx, tenant.schoolId);
    if (!entitlements.customDomainsEnabled) {
      throw new SchoolDomainError("The current subscription does not include custom domains.", 409, "ENTITLEMENT_UNAVAILABLE");
    }

    const subscription = await tx.schoolSubscription.findFirst({
      where: {
        schoolId: tenant.schoolId,
        status: { in: ["TRIALING", "ACTIVE", "PAST_DUE", "GRACE_PERIOD"] },
      },
      orderBy: { createdAt: "desc" },
      include: { planVersion: { select: { configuration: true } } },
    });
    if (!subscription) {
      throw new SchoolDomainError("Custom domains require an eligible subscription.", 409, "ENTITLEMENT_UNAVAILABLE");
    }
    const parsedConfiguration = z.object({
      limits: z.record(z.string(), z.string().nullable()).optional(),
    }).passthrough().safeParse(subscription.planVersion.configuration);
    const configured = parsedConfiguration.success ? parsedConfiguration.data.limits?.customDomains : undefined;
    if (configured === undefined) {
      throw new SchoolDomainError("Custom-domain usage is unknown for this subscription.", 409, "USAGE_UNKNOWN");
    }
    const counts = await tx.domain.groupBy({
      by: ["lifecycleStatus"],
      where: { schoolId: tenant.schoolId, type: "CUSTOM", archivedAt: null },
      _count: { _all: true },
    });
    const activeCount = BigInt(counts.find((row) => row.lifecycleStatus === "ACTIVE")?._count._all ?? 0);
    const pendingCount = BigInt(counts.filter((row) => row.lifecycleStatus === "PENDING").reduce((sum, row) => sum + row._count._all, 0));
    const capacity = configured === null
      ? { allowed: true as const, remaining: null }
      : checkDomainCapacity({
          limit: { kind: "LIMITED", value: BigInt(configured) },
          activeCount,
          pendingCount,
          requested: 1n,
        });
    if (!capacity.allowed) throw new SchoolDomainError("Custom-domain limit reached.", 409, "LIMIT_REACHED");

    const existing = await tx.domain.findUnique({
      where: { hostname: hostname },
      select: { id: true, schoolId: true, lifecycleStatus: true, archivedAt: true },
    });
    if (existing) {
      if (existing.archivedAt && existing.schoolId !== tenant.schoolId) {
        throw new SchoolDomainError("The hostname is quarantined and cannot be reassigned.", 409, "CONFLICT");
      }
      throw new SchoolDomainError("Hostname is already registered.", 409, "CONFLICT");
    }
    const challenge = createOwnershipChallenge(hostname, process.env.DOMAIN_VERIFICATION_TTL_MINUTES ? Number(process.env.DOMAIN_VERIFICATION_TTL_MINUTES) : 1440);
    const domain = await tx.domain.create({
      data: {
        id: randomUUID(),
        schoolId: tenant.schoolId,
        hostname,
        normalizedHostname: hostname,
        type: "CUSTOM",
        verificationStatus: "PENDING",
        verificationTokenHash: challenge.tokenHash,
        lifecycleStatus: "PENDING",
        dnsStatus: "UNKNOWN",
        certificateStatus: "NOT_REQUESTED",
        routingStatus: "DISABLED",
        isPrimary: false,
        redirectToPrimary: parsed.data.redirectToPrimary,
      },
    });
    await tx.domainVerificationChallenge.updateMany({
      where: { domainId: domain.id, status: "PENDING" },
      data: { status: "REVOKED" },
    });
    await tx.domainVerificationChallenge.create({
      data: {
        id: randomUUID(),
        domainId: domain.id,
        schoolId: tenant.schoolId,
        hostname,
        recordName: challenge.recordName,
        tokenHash: challenge.tokenHash,
        status: "PENDING",
        expiresAt: new Date(Date.now() + challenge.expiresInMinutes * 60_000),
      },
    });
    await tx.domainLifecycleEvent.create({
      data: {
        id: randomUUID(),
        domainId: domain.id,
        schoolId: tenant.schoolId,
        actorId: actor.userId,
        action: "DOMAIN_CONNECTED",
        fromStatus: null,
        toStatus: "PENDING",
        reason: "Custom domain reservation created",
        metadata: { hostname },
      },
    });
    await writeAuditEvent(tx, tenant, {
      action: "domain.connected",
      entityType: "Domain",
      entityId: domain.id,
      metadata: { hostname },
    });
    return {
      domain,
      challenge: {
        recordName: challenge.recordName,
        recordValue: challenge.recordValue,
        expiresInMinutes: challenge.expiresInMinutes,
      },
    };
  });
}

export async function regenerateSchoolDomainChallenge(actor: VerifiedSchoolActor, domainId: string) {
  const tenant = context(actor);
  if (!z.uuid().safeParse(domainId).success) throw new SchoolDomainError("Invalid domain identifier.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), tenant, async (tx) => {
    await requirePermission(tx, actor, "school.domains.verify");
    const domain = await tx.domain.findFirst({ where: { id: domainId, schoolId: tenant.schoolId } });
    if (!domain) throw new SchoolDomainError("Domain not found.", 404, "NOT_FOUND");
    if (domain.verificationStatus === "VERIFIED") throw new SchoolDomainError("Verified domains do not need a new ownership challenge.", 409, "CONFLICT");
    await tx.domainVerificationChallenge.updateMany({
      where: { domainId, status: "PENDING" },
      data: { status: "REVOKED" },
    });
    const challenge = createOwnershipChallenge(domain.normalizedHostname, process.env.DOMAIN_VERIFICATION_TTL_MINUTES ? Number(process.env.DOMAIN_VERIFICATION_TTL_MINUTES) : 1440);
    await tx.domain.update({
      where: { id: domain.id },
      data: { verificationTokenHash: challenge.tokenHash, verificationStatus: "PENDING" },
    });
    await tx.domainVerificationChallenge.create({
      data: {
        id: randomUUID(),
        domainId,
        schoolId: tenant.schoolId,
        hostname: domain.normalizedHostname,
        recordName: challenge.recordName,
        tokenHash: challenge.tokenHash,
        status: "PENDING",
        expiresAt: new Date(Date.now() + challenge.expiresInMinutes * 60_000),
      },
    });
    return { recordName: challenge.recordName, recordValue: challenge.recordValue, expiresInMinutes: challenge.expiresInMinutes };
  });
}

export async function verifySchoolDomainOwnership(actor: VerifiedSchoolActor, domainId: string) {
  const tenant = context(actor);
  if (!z.uuid().safeParse(domainId).success) throw new SchoolDomainError("Invalid domain identifier.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), tenant, async (tx) => {
    await requirePermission(tx, actor, "school.domains.verify");
    const domain = await tx.domain.findFirst({
      where: { id: domainId, schoolId: tenant.schoolId },
      include: { challenges: { where: { status: "PENDING" }, orderBy: { createdAt: "desc" }, take: 1 } },
    });
    if (!domain) throw new SchoolDomainError("Domain not found.", 404, "NOT_FOUND");
    const challenge = domain.challenges[0];
    if (!challenge) throw new SchoolDomainError("No active ownership challenge exists.", 409, "CHALLENGE_MISSING");
    if (challenge.expiresAt <= new Date()) {
      await tx.domainVerificationChallenge.update({ where: { id: challenge.id }, data: { status: "EXPIRED" } });
      throw new SchoolDomainError("Ownership challenge expired.", 409, "CHALLENGE_EXPIRED");
    }
    const result = await resolveOwnershipTxt(challenge.recordName);
    const verified = result.observed.some((value) => verifyOwnershipChallengeToken(value, challenge.tokenHash));
    await tx.domainVerificationChallenge.update({
      where: { id: challenge.id },
      data: {
        attemptCount: { increment: 1 },
        lastAttemptAt: new Date(),
        status: verified ? "VERIFIED" : "FAILED",
      },
    });
    await tx.domainDnsCheck.create({
      data: {
        id: randomUUID(),
        domainId,
        schoolId: tenant.schoolId,
        hostname: domain.normalizedHostname,
        status: verified ? "CONFIGURED" : "PENDING",
        recordType: "TXT",
        observedValues: result.observed,
        expectedValues: [challenge.recordName],
        diagnosticCode: verified ? "OWNERSHIP_VERIFIED" : result.status,
      },
    });
    if (!verified) {
      await tx.domain.update({
        where: { id: domain.id },
        data: { verificationStatus: "PENDING", dnsStatus: "PENDING", lastCheckedAt: new Date() },
      });
      return { verified: false, status: result.status };
    }
    await tx.domain.update({
      where: { id: domain.id },
      data: {
        verificationStatus: "VERIFIED",
        verifiedAt: new Date(),
        verificationTokenHash: challenge.tokenHash,
        dnsStatus: "PENDING",
        lastCheckedAt: new Date(),
        lastSuccessfulCheckAt: new Date(),
      },
    });
    await tx.domainLifecycleEvent.create({
      data: {
        id: randomUUID(),
        domainId,
        schoolId: tenant.schoolId,
        actorId: actor.userId,
        action: "OWNERSHIP_VERIFIED",
        fromStatus: "PENDING",
        toStatus: "VERIFIED",
      },
    });
    return { verified: true, status: "SAFE" };
  });
}

export async function checkSchoolDomainDns(actor: VerifiedSchoolActor, domainId: string) {
  const tenant = context(actor);
  if (!z.uuid().safeParse(domainId).success) throw new SchoolDomainError("Invalid domain identifier.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), tenant, async (tx) => {
    await requirePermission(tx, actor, "school.domains.verify");
    const domain = await tx.domain.findFirst({ where: { id: domainId, schoolId: tenant.schoolId } });
    if (!domain) throw new SchoolDomainError("Domain not found.", 404, "NOT_FOUND");
    if (domain.verificationStatus !== "VERIFIED") throw new SchoolDomainError("Verify ownership before DNS validation.", 409, "OWNERSHIP_PENDING");
    const approvedIpv4 = (process.env.VPS_PUBLIC_IPV4 ?? "").split(",").map((value) => value.trim()).filter(Boolean);
    if (approvedIpv4.length === 0) {
      await tx.domain.update({
        where: { id: domain.id },
        data: { dnsStatus: "UNAVAILABLE", lastCheckedAt: new Date() },
      });
      await tx.domainDnsCheck.create({
        data: {
          id: randomUUID(), domainId, schoolId: tenant.schoolId, hostname: domain.normalizedHostname,
          status: "UNAVAILABLE", recordType: "A", observedValues: [], expectedValues: [],
          diagnosticCode: "VPS_PUBLIC_IPV4_UNCONFIGURED",
        },
      });
      return { status: "UNAVAILABLE", observed: [], diagnosticCode: "VPS_PUBLIC_IPV4_UNCONFIGURED" };
    }
    const result = await resolveApprovedARecords(domain.normalizedHostname, approvedIpv4);
    const dnsStatus = result.status === "SAFE" ? "CONFIGURED" : result.status === "MISSING_RECORD" ? "PENDING" : result.status === "DNS_TEMPORARY_FAILURE" ? "UNAVAILABLE" : "MISCONFIGURED";
    await tx.domainDnsCheck.create({
      data: {
        id: randomUUID(), domainId, schoolId: tenant.schoolId, hostname: domain.normalizedHostname,
        status: dnsStatus, recordType: "A", observedValues: result.observed,
        expectedValues: approvedIpv4, diagnosticCode: result.status,
      },
    });
    await tx.domain.update({
      where: { id: domain.id },
      data: {
        dnsStatus,
        lastCheckedAt: new Date(),
        ...(dnsStatus === "CONFIGURED" ? { lastSuccessfulCheckAt: new Date() } : {}),
      },
    });
    return { status: dnsStatus, observed: result.observed, diagnosticCode: result.status };
  });
}

export async function setSchoolPrimaryDomain(actor: VerifiedSchoolActor, domainId: string) {
  const tenant = context(actor);
  if (!z.uuid().safeParse(domainId).success) throw new SchoolDomainError("Invalid domain identifier.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), tenant, async (tx) => {
    await requirePermission(tx, actor, "school.domains.set_primary");
    const domain = await tx.domain.findFirst({ where: { id: domainId, schoolId: tenant.schoolId } });
    if (!domain) throw new SchoolDomainError("Domain not found.", 404, "NOT_FOUND");
    if (domain.verificationStatus !== "VERIFIED" || domain.dnsStatus !== "CONFIGURED" || domain.routingStatus !== "ACTIVE") {
      throw new SchoolDomainError("Only verified, routed, configured domains can become primary.", 409, "PREREQUISITES_PENDING");
    }
    await tx.domain.updateMany({
      where: { schoolId: tenant.schoolId, isPrimary: true },
      data: { isPrimary: false },
    });
    await tx.domain.update({
      where: { id: domain.id },
      data: { isPrimary: true, lifecycleStatus: "ACTIVE" },
    });
    await tx.domainLifecycleEvent.create({
      data: {
        id: randomUUID(), domainId, schoolId: tenant.schoolId, actorId: actor.userId,
        action: "PRIMARY_DOMAIN_CHANGED", toStatus: "ACTIVE",
        reason: "Authorized primary-domain selection",
        metadata: { hostname: domain.normalizedHostname },
      },
    });
    await writeAuditEvent(tx, tenant, {
      action: "domain.primary_changed",
      entityType: "Domain",
      entityId: domain.id,
      metadata: { hostname: domain.normalizedHostname },
    });
    await invalidatePublicDomainCache(domain.normalizedHostname);
    return domain;
  });
}

export async function disconnectSchoolDomain(actor: VerifiedSchoolActor, domainId: string, reason: unknown) {
  const tenant = context(actor);
  if (!z.uuid().safeParse(domainId).success) throw new SchoolDomainError("Invalid domain identifier.", 400, "INVALID_INPUT");
  const parsed = z.object({ reason: z.string().trim().min(1).max(500) }).strict().safeParse(reason);
  if (!parsed.success) throw new SchoolDomainError("A disconnect reason is required.", 400, "INVALID_INPUT");
  return withTenantTransaction(getPrismaClient(), tenant, async (tx) => {
    await requirePermission(tx, actor, "school.domains.disconnect");
    const domain = await tx.domain.findFirst({ where: { id: domainId, schoolId: tenant.schoolId } });
    if (!domain) throw new SchoolDomainError("Domain not found.", 404, "NOT_FOUND");
    if (domain.archivedAt) throw new SchoolDomainError("Domain is already disconnected.", 409, "CONFLICT");
    await tx.domain.update({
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
        id: randomUUID(), domainId, schoolId: tenant.schoolId, actorId: actor.userId,
        action: "DOMAIN_DISCONNECTED", fromStatus: domain.lifecycleStatus, toStatus: "DISABLED",
        reason: parsed.data.reason, metadata: { hostname: domain.normalizedHostname },
      },
    });
    await writeAuditEvent(tx, tenant, {
      action: "domain.disconnected",
      entityType: "Domain",
      entityId: domain.id,
      metadata: { hostname: domain.normalizedHostname, reason: parsed.data.reason },
    });
    await invalidatePublicDomainCache(domain.normalizedHostname);
    return { disconnected: true, hostname: domain.normalizedHostname };
  });
}
