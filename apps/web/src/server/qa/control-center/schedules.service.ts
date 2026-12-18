import "server-only";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { requireQaPermission, QaControlCenterError, withQaPlatformTransaction } from "./qa-access";
import { getQaExecutionProfile } from "./profile-registry";
import { requireQaExecutionEnvironment } from "./qa-environment";
import { nextQaScheduleOccurrence, validateQaSchedule } from "./schedule-registry";
import { syncQaSchedule } from "./queue";

function validateScheduleInput(input: { name: string; profileId: string; cronExpression: string; timezone: string }) {
  const profile = getQaExecutionProfile(input.profileId);
  if (!profile) throw new QaControlCenterError("Only approved QA profiles can be scheduled.", 400, "PROFILE_NOT_APPROVED");
  if (input.name.trim().length < 3) throw new QaControlCenterError("Schedule names must contain at least three characters.", 400, "INVALID_SCHEDULE_NAME");
  let cron;
  try { cron = validateQaSchedule(input.cronExpression, input.timezone); }
  catch (error) { throw new QaControlCenterError(error instanceof Error ? error.message : "The schedule is invalid.", 400, "INVALID_SCHEDULE"); }
  return { ...input, name: input.name.trim(), ...cron };
}

export async function listQaSchedules(actor: VerifiedPlatformActor) {
  await requireQaPermission(actor, "view");
  return withQaPlatformTransaction(actor, async (transaction) => {
    const schedules = await transaction.qaSchedule.findMany({
      orderBy: [{ enabled: "desc" }, { name: "asc" }],
      take: 100,
      select: {
        id: true, name: true, profileId: true, cronExpression: true, timezone: true, enabled: true,
        notifyOnFailure: true, lastTriggeredAt: true, lastResult: true, createdAt: true, updatedAt: true,
        runs: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true, runKey: true, status: true, sourceRevision: true, createdAt: true, finishedAt: true, durationMs: true } },
      },
    });
    return schedules.map(({ runs, ...schedule }) => ({
      ...schedule,
      nextRunAt: schedule.enabled ? nextQaScheduleOccurrence(schedule.cronExpression, schedule.timezone)?.toISOString() ?? null : null,
      latestRun: runs[0] ?? null,
    }));
  });
}

export async function createQaSchedule(actor: VerifiedPlatformActor, input: {
  name: string; profileId: string; cronExpression: string; timezone: string; enabled?: boolean; notifyOnFailure?: boolean;
}) {
  await requireQaPermission(actor, "manage");
  if (!actor.platformMembershipId) throw new QaControlCenterError("A verified platform membership is required.", 403, "FORBIDDEN");
  const valid = validateScheduleInput(input);
  const enabled = input.enabled ?? false;
  if (enabled) await requireQaExecutionEnvironment();
  const schedule = await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.create({
    data: {
      name: valid.name,
      profileId: valid.profileId,
      cronExpression: valid.cronExpression,
      timezone: valid.timezone,
      enabled: false,
      notifyOnFailure: input.notifyOnFailure ?? true,
      ownerUserId: actor.userId,
      ownerPlatformMembershipId: actor.platformMembershipId!,
    },
    select: { id: true, name: true, profileId: true, cronExpression: true, timezone: true, enabled: true, notifyOnFailure: true, lastTriggeredAt: true, lastResult: true, createdAt: true, updatedAt: true },
  }));
  if (enabled) {
    try {
      await syncQaSchedule({ scheduleId: schedule.id, enabled: true, cronExpression: schedule.cronExpression, timezone: schedule.timezone, profileId: schedule.profileId, actor: { userId: actor.userId, platformMembershipId: actor.platformMembershipId } });
      await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.update({ where: { id: schedule.id }, data: { enabled: true } }));
      schedule.enabled = true;
    } catch {
      await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.delete({ where: { id: schedule.id } })).catch(() => undefined);
      throw new QaControlCenterError("The isolated QA queue could not register this schedule. No schedule was saved.", 503, "QA_SCHEDULE_QUEUE_UNAVAILABLE");
    }
  }
  await withQaPlatformTransaction(actor, (transaction) => transaction.auditLog.create({
    data: { actorId: actor.userId, action: "QA_SCHEDULE_CREATED", entityType: "QaSchedule", entityId: schedule.id, metadata: { profileId: schedule.profileId, enabled: schedule.enabled } },
  }));
  return { ...schedule, nextRunAt: schedule.enabled ? nextQaScheduleOccurrence(schedule.cronExpression, schedule.timezone)?.toISOString() ?? null : null, latestRun: null };
}

export async function updateQaSchedule(actor: VerifiedPlatformActor, scheduleId: string, input: {
  name?: string; profileId?: string; cronExpression?: string; timezone?: string; enabled?: boolean; notifyOnFailure?: boolean;
}) {
  await requireQaPermission(actor, "manage");
  const existing = await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.findUnique({ where: { id: scheduleId } }));
  if (!existing) throw new QaControlCenterError("The requested schedule does not exist.", 404, "SCHEDULE_NOT_FOUND");
  const valid = validateScheduleInput({
    name: input.name ?? existing.name,
    profileId: input.profileId ?? existing.profileId,
    cronExpression: input.cronExpression ?? existing.cronExpression,
    timezone: input.timezone ?? existing.timezone,
  });
  const enabled = input.enabled ?? existing.enabled;
  if (enabled) await requireQaExecutionEnvironment();
  const updated = await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.update({
    where: { id: scheduleId },
    data: {
      name: valid.name,
      profileId: valid.profileId,
      cronExpression: valid.cronExpression,
      timezone: valid.timezone,
      enabled,
      ...(input.notifyOnFailure === undefined ? {} : { notifyOnFailure: input.notifyOnFailure }),
    },
    select: { id: true, name: true, profileId: true, cronExpression: true, timezone: true, enabled: true, notifyOnFailure: true, lastTriggeredAt: true, lastResult: true, createdAt: true, updatedAt: true },
  }));
  try {
    await syncQaSchedule({ scheduleId, enabled, cronExpression: updated.cronExpression, timezone: updated.timezone, profileId: updated.profileId, actor: { userId: existing.ownerUserId, platformMembershipId: existing.ownerPlatformMembershipId } });
  } catch {
    if (enabled) await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.update({ where: { id: scheduleId }, data: { enabled: false } })).catch(() => undefined);
    if (enabled) throw new QaControlCenterError("The isolated QA queue could not register this schedule. The schedule was paused.", 503, "QA_SCHEDULE_QUEUE_UNAVAILABLE");
  }
  await withQaPlatformTransaction(actor, (transaction) => transaction.auditLog.create({
    data: { actorId: actor.userId, action: enabled ? "QA_SCHEDULE_UPDATED" : "QA_SCHEDULE_PAUSED", entityType: "QaSchedule", entityId: scheduleId, metadata: { profileId: updated.profileId, enabled } },
  }));
  return { ...updated, nextRunAt: enabled ? nextQaScheduleOccurrence(updated.cronExpression, updated.timezone)?.toISOString() ?? null : null };
}

export async function deleteQaSchedule(actor: VerifiedPlatformActor, scheduleId: string) {
  await requireQaPermission(actor, "manage");
  const existing = await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.findUnique({ where: { id: scheduleId }, select: { id: true } }));
  if (!existing) throw new QaControlCenterError("The requested schedule does not exist.", 404, "SCHEDULE_NOT_FOUND");
  await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.delete({ where: { id: scheduleId } }));
  await syncQaSchedule({ scheduleId, enabled: false }).catch(() => undefined);
  await withQaPlatformTransaction(actor, (transaction) => transaction.auditLog.create({
    data: { actorId: actor.userId, action: "QA_SCHEDULE_DELETED", entityType: "QaSchedule", entityId: scheduleId, metadata: {} },
  }));
  return { deleted: true, scheduleId };
}
