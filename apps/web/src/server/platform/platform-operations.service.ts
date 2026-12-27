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

export async function listPlatformMaintenanceSchedules(actor: VerifiedPlatformActor) {
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.incidents.manage");
    return tx.maintenanceSchedule.findMany({ orderBy: [{ plannedStart: "desc" }, { createdAt: "desc" }], take: 100 });
  });
}

export async function createPlatformMaintenanceSchedule(actor: VerifiedPlatformActor, rawInput: unknown) {
  const parsed = z.object({
    title: z.string().trim().min(3).max(200),
    description: z.string().trim().min(10).max(10_000),
    affectedServices: z.array(z.string().trim().min(1).max(80)).min(1).max(20),
    plannedStart: z.coerce.date(),
    plannedEnd: z.coerce.date(),
    expectedImpact: z.string().trim().min(3).max(500),
  }).strict().safeParse(rawInput);
  if (!parsed.success || parsed.data.plannedStart >= parsed.data.plannedEnd)
    throw new PlatformOperationsError("Enter a valid maintenance window and affected services.", 400, "INVALID_INPUT");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.incidents.manage");
    const schedule = await tx.maintenanceSchedule.create({
      data: {
        id: randomUUID(),
        title: parsed.data.title,
        description: sanitizeSupportText(parsed.data.description, 10_000),
        affectedServices: [...new Set(parsed.data.affectedServices)],
        plannedStart: parsed.data.plannedStart,
        plannedEnd: parsed.data.plannedEnd,
        expectedImpact: sanitizeSupportText(parsed.data.expectedImpact, 500),
        publicVisible: false,
        status: "SCHEDULED",
      },
    });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "maintenance.schedule.created",
      entityType: "MaintenanceSchedule",
      entityId: schedule.id,
      metadata: { affectedServiceCount: schedule.affectedServices.length, published: false },
    });
    return schedule;
  });
}

export async function publishPlatformMaintenanceSchedule(actor: VerifiedPlatformActor, scheduleId: string) {
  if (!z.uuid().safeParse(scheduleId).success) throw new PlatformOperationsError("Invalid maintenance identifier.", 400, "INVALID_INPUT");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.incidents.publish");
    const schedule = await tx.maintenanceSchedule.findUnique({ where: { id: scheduleId } });
    if (!schedule) throw new PlatformOperationsError("Maintenance schedule not found.", 404, "NOT_FOUND");
    if (schedule.status === "CANCELLED" || schedule.status === "COMPLETED")
      throw new PlatformOperationsError("This maintenance schedule cannot be published.", 409, "CONFLICT");
    const updated = await tx.maintenanceSchedule.update({
      where: { id: schedule.id },
      data: { publicVisible: true, publishedAt: schedule.publishedAt ?? new Date() },
    });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "maintenance.schedule.published",
      entityType: "MaintenanceSchedule",
      entityId: schedule.id,
      metadata: { affectedServiceCount: schedule.affectedServices.length },
    });
    return updated;
  });
}

export async function updatePlatformMaintenanceScheduleStatus(actor: VerifiedPlatformActor, scheduleId: string, rawInput: unknown) {
  if (!z.uuid().safeParse(scheduleId).success) throw new PlatformOperationsError("Invalid maintenance identifier.", 400, "INVALID_INPUT");
  const parsed = z.object({ status: z.enum(["IN_PROGRESS", "COMPLETED", "CANCELLED"]) }).strict().safeParse(rawInput);
  if (!parsed.success) throw new PlatformOperationsError("Choose a valid maintenance status.", 400, "INVALID_INPUT");
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.incidents.manage");
    const schedule = await tx.maintenanceSchedule.findUnique({ where: { id: scheduleId } });
    if (!schedule) throw new PlatformOperationsError("Maintenance schedule not found.", 404, "NOT_FOUND");
    if (schedule.status === "CANCELLED" || schedule.status === "COMPLETED")
      throw new PlatformOperationsError("A completed or cancelled schedule is final.", 409, "CONFLICT");
    const updated = await tx.maintenanceSchedule.update({
      where: { id: schedule.id },
      data: {
        status: parsed.data.status,
        ...(parsed.data.status === "CANCELLED" ? { publicVisible: false } : {}),
      },
    });
    await writePlatformAuditEvent(tx, { actorId: actor.userId, platformMembershipId: actor.platformMembershipId! }, {
      action: "maintenance.schedule.status_changed",
      entityType: "MaintenanceSchedule",
      entityId: schedule.id,
      metadata: { fromStatus: schedule.status, toStatus: parsed.data.status },
    });
    return updated;
  });
}

export async function listOperationalAlerts(actor: VerifiedPlatformActor, status?: "OPEN" | "ACKNOWLEDGED" | "RESOLVED") {
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.operations.manage_alerts");
    return tx.operationalAlert.findMany({ where: status ? { status } : {}, orderBy: [{ lastSeenAt: "desc" }, {id:"desc"}], take: 100 });
  });
}

export async function listVerifiedOperationsHealth(actor: VerifiedPlatformActor) {
  return transaction(actor, async (tx) => {
    await requirePermission(tx, actor, "platform.operations.view");
    const started = performance.now();
    await tx.$queryRaw`SELECT 1`;
    const latencyMs = Math.round((performance.now() - started) * 10) / 10;
    const [alerts, recentHealth] = await Promise.all([
      tx.operationalAlert.count({ where: { status: { in: ["OPEN", "ACKNOWLEDGED"] } } }),
      tx.serviceHealthSnapshot.findMany({ orderBy: { measuredAt: "desc" }, take: 100 }),
    ]);
    return {
      database: { state: "MEASURED", latencyMs, source: "PostgreSQL" },
      redis: { state: "UNKNOWN", source: "Redis" },
      activeAlerts: alerts,
      recentSnapshots: recentHealth,
    };
  });
}
