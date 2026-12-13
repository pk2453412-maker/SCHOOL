import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getPrismaClient, type Prisma } from "@arclivo/database/client";
import { withPlatformTransaction } from "@arclivo/database/tenant";
import { writePlatformAuditEvent } from "@arclivo/database/audit";
import { authorizePlatformPermissionInTransaction, type VerifiedPlatformActor } from "@arclivo/permissions/server";
import { sanitizeSupportText } from "@arclivo/support";

export class PlatformOperationsError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) {
    super(message);
    this.name = "PlatformOperationsError";
  }
}

function transaction<Result>(actor: VerifiedPlatformActor, operation: (tx: Prisma.TransactionClient) => Promise<Result>) {
  if (!actor.platformMembershipId) throw new PlatformOperationsError("A verified platform context is required.", 403, "FORBIDDEN");
  return withPlatformTransaction(getPrismaClient(), { userId: actor.userId, platformMembershipId: actor.platformMembershipId }, operation);
}

async function requirePermission(tx: Prisma.TransactionClient, actor: VerifiedPlatformActor, permission: string) {
  const decision = await authorizePlatformPermissionInTransaction(tx, { actor, permission });
  if (!decision.allowed || decision.scope !== "PLATFORM") throw new PlatformOperationsError("This operation is not authorized.", 403, "FORBIDDEN");
}

export async function createPlatformIncident(actor: VerifiedPlatformActor, input: unknown) {
  const parsed = z.object({
    title: z.string().trim().min(3).max(200),
    severity: z.enum(["MINOR","MAJOR","CRITICAL"]),
    affectedServices: z.array(z.string().trim().min(1).max(80)).min(1).max(20),
    publicSummary: z.string().trim().min(10).max(20_000),
    internalNotes: z.string().trim().min(10).max(20_000),
  }).strict().safeParse(input);
  if (!parsed.success) throw new PlatformOperationsError("The incident is invalid.", 400, "INVALID_INPUT");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.incidents.manage");
    const incident = await tx.platformIncident.create({
      data: {
        id: randomUUID(),
        title: parsed.data.title,
        severity: parsed.data.severity,
        affectedServices: parsed.data.affectedServices,
        publicSummary: sanitizeSupportText(parsed.data.publicSummary, 20_000),
        internalNotes: sanitizeSupportText(parsed.data.internalNotes, 20_000),
      },
    });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "incident.created",
      entityType: "PlatformIncident",
      entityId: incident.id,
      metadata: { severity: parsed.data.severity, affectedServiceCount: parsed.data.affectedServices.length },
    });
    return incident;
  });
}

export async function publishPlatformIncident(actor: VerifiedPlatformActor, incidentId: string) {
  if (!z.uuid().safeParse(incidentId).success) throw new PlatformOperationsError("Invalid incident identifier.", 400, "INVALID_INPUT");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.incidents.publish");
    const incident = await tx.platformIncident.findUnique({ where: { id: incidentId } });
    if (!incident) throw new PlatformOperationsError("Incident not found.", 404, "NOT_FOUND");
    const updated = await tx.platformIncident.update({ where: { id: incidentId }, data: { publishedAt: incident.publishedAt ?? new Date() } });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "incident.published",
      entityType: "PlatformIncident",
      entityId: incident.id,
      metadata: { sanitizedPublicSummary: true },
    });
    return updated;
  });
}

export async function listOperationalAlerts(actor: VerifiedPlatformActor) {
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.operations.manage_alerts");
    return tx.operationalAlert.findMany({ orderBy: [{ status: "asc" }, { lastSeenAt: "desc" }], take: 100 });
  });
}

export async function listVerifiedOperationsHealth(actor: VerifiedPlatformActor) {
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.operations.view");
    const [database, redis, alerts, recentHealth] = await Promise.all([
      tx.$queryRaw<{ latency_ms: number }[]>`SELECT 1 AS latency_ms`,
      Promise.resolve(null),
      tx.operationalAlert.count({ where: { status: { in: ["OPEN", "ACKNOWLEDGED"] } } }),
      tx.serviceHealthSnapshot.findMany({ orderBy: { measuredAt: "desc" }, take: 100 }),
    ]);
    return {
      database: { state: "MEASURED", latencyMs: null, source: "PostgreSQL" },
      redis: redis === null ? { state: "UNKNOWN", source: "Redis" } : redis,
      activeAlerts: alerts,
      recentSnapshots: recentHealth,
    };
  });
}
