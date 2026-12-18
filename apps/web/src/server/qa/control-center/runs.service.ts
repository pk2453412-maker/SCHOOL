import "server-only";
import { randomUUID } from "node:crypto";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { requireQaPermission, QaControlCenterError, withQaPlatformTransaction } from "./qa-access";
import { enqueueQaRun } from "./queue";
import { getQaExecutionProfile } from "./profile-registry";
import { requireQaExecutionEnvironment } from "./qa-environment";
import { appendQaRunEvent } from "./run-events";
import { compareQaResults, type QaComparableResult, type QaResultStatus } from "./metrics";
import type { QaChangePlan } from "./change-selection";

const terminalStatuses = ["COMPLETED", "COMPLETED_WITH_FAILURES", "CANCELLED", "BLOCKED", "INTERRUPTED", "FAILED"];
const qaResultStatuses: QaResultStatus[] = ["PASSED", "FAILED", "SKIPPED", "BLOCKED", "PENDING"];

function toComparableResults(results: { testKey: string; testName: string; status: string }[]): QaComparableResult[] {
  return results.map((result) => {
    if (!qaResultStatuses.includes(result.status as QaResultStatus))
      throw new QaControlCenterError("A stored QA result has an unsupported status.", 500, "INVALID_STORED_RESULT_STATUS");
    return { ...result, status: result.status as QaResultStatus };
  });
}

async function auditQaRunAction(actor: VerifiedPlatformActor, runId: string, action: string) {
  if (!actor.platformMembershipId) return;
  await withQaPlatformTransaction(actor, (transaction) => transaction.auditLog.create({
    data: { actorId: actor.userId, action, entityType: "QaTestRun", entityId: runId, metadata: { runId } },
  }));
}

function getSourceRevision(): string | null {
  const value = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GIT_COMMIT_SHA ?? null;
  return value && /^[a-f0-9]{7,40}$/i.test(value) ? value : null;
}

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

async function createRunRecord(input: {
  actor: VerifiedPlatformActor;
  profileId: string;
  idempotencyKey: string;
  parentRunId?: string;
  retryCount?: number;
  scheduleId?: string;
  selection?: QaChangePlan;
}) {
  const profile = getQaExecutionProfile(input.profileId);
  if (!profile) throw new QaControlCenterError("The selected QA profile is not approved.", 400, "PROFILE_NOT_APPROVED");
  const platformMembershipId = input.actor.platformMembershipId;
  if (!platformMembershipId) throw new QaControlCenterError("A verified platform membership is required to queue QA work.", 403, "FORBIDDEN");

  return withQaPlatformTransaction(input.actor, async (transaction) => {
    const existing = await transaction.qaTestRun.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
    if (existing) return existing;

    const active = await transaction.qaTestRun.findUnique({ where: { executionLockKey: profile.id } });
    if (active) throw new QaControlCenterError("This approved profile already has a queued or active run.", 409, "RUN_ALREADY_ACTIVE");
    const queuedCount = await transaction.qaTestRun.count({ where: { status: { in: ["QUEUED", "PREPARING", "VALIDATING", "EXECUTING", "COLLECTING", "GENERATING", "CANCEL_REQUESTED"] } } });
    if (queuedCount >= 10) throw new QaControlCenterError("The dedicated QA queue is full. Wait for existing runs to finish.", 429, "QA_QUEUE_CAPACITY_REACHED");

    const runKey = randomUUID();
    const sourceRevision = getSourceRevision();
    const created = await transaction.qaTestRun.create({
      data: {
        runKey,
        idempotencyKey: input.idempotencyKey,
        executionLockKey: profile.id,
        profileId: profile.id,
        profileName: profile.name,
        executionType: profile.testType,
        status: "QUEUED",
        stage: "QUEUED",
        triggeredByUserId: input.actor.userId,
        triggeredByPlatformMembershipId: platformMembershipId,
        environmentId: "dedicated-local-qa",
        sourceRevision,
        buildIdentifier: sourceRevision,
        parentRunId: input.parentRunId,
        scheduleId: input.scheduleId,
        retryCount: input.retryCount ?? 0,
        expectedTests: null,
        pendingTests: 0,
        resourceProfile: profile.resourceProfile,
        selectedRoles: [],
        selectedModules: input.selection?.affectedModules ?? [],
        browserProfiles: [],
        lastEventSequence: 1,
        metadata: {
          expectedArtifactTypes: [...profile.expectedArtifactTypes],
          estimateMinutes: profile.expectedDurationMinutes,
          fixturePolicy: "fictional-only",
          ...(input.selection ? {
            changeSelection: {
              level: input.selection.level,
              confidence: input.selection.confidence,
              affectedModules: input.selection.affectedModules,
              dependencies: input.selection.dependencies,
              changedFiles: input.selection.changedFiles.slice(0, 100),
              omittedFileCount: input.selection.omittedFileCount + Math.max(0, input.selection.changedFiles.length - 100),
              unavailableSuites: input.selection.unavailableSuites,
            },
          } : {}),
        },
        events: {
          create: {
            sequence: 1,
            stage: "QUEUED",
            eventType: "RUN_QUEUED",
            message: `Queued approved profile ${profile.id}.`,
            metadata: { profileId: profile.id },
          },
        },
      },
    });
    await transaction.auditLog.create({
      data: {
        actorId: input.actor.userId,
        action: "QA_RUN_QUEUED",
        entityType: "QaTestRun",
        entityId: created.id,
        metadata: { runKey, profileId: profile.id, retryOfRunId: input.parentRunId ?? null },
      },
    });
    return created;
  });
}

export async function startQaRun(input: {
  actor: VerifiedPlatformActor;
  profileId: string;
  idempotencyKey: string;
  scheduleId?: string;
  selection?: QaChangePlan;
}) {
  await requireQaPermission(input.actor, "manage");
  const existing = await withQaPlatformTransaction(input.actor, (transaction) =>
    transaction.qaTestRun.findUnique({ where: { idempotencyKey: input.idempotencyKey } }),
  );
  if (existing) return { run: existing, alreadyCreated: true };

  const profile = getQaExecutionProfile(input.profileId);
  if (!profile) throw new QaControlCenterError("The selected QA profile is not approved.", 400, "PROFILE_NOT_APPROVED");
  if (input.scheduleId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.scheduleId))
    throw new QaControlCenterError("The selected schedule reference is invalid.", 400, "INVALID_SCHEDULE_ID");
  await requireQaExecutionEnvironment();

  let run;
  try {
    run = await createRunRecord(input);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const duplicate = await withQaPlatformTransaction(input.actor, (transaction) =>
        transaction.qaTestRun.findUnique({ where: { idempotencyKey: input.idempotencyKey } }),
      );
      if (duplicate) return { run: duplicate, alreadyCreated: true };
      throw new QaControlCenterError("A run for this profile is already active. Wait for it to finish before starting another.", 409, "RUN_ALREADY_ACTIVE");
    }
    throw error;
  }

  try {
    await enqueueQaRun({ runId: run.id, actor: input.actor });
    return { run, alreadyCreated: false };
  } catch {
    await appendQaRunEvent({
      actor: input.actor,
      runId: run.id,
      stage: "BLOCKED",
      eventType: "QUEUE_UNAVAILABLE",
      message: "The dedicated QA queue could not accept this run. Check isolated worker configuration.",
      runUpdate: {
        status: "BLOCKED",
        executionLockKey: null,
        finishedAt: new Date(),
        pendingTests: 0,
      },
    });
    throw new QaControlCenterError("The dedicated QA queue is unavailable. No test process was started.", 503, "QA_QUEUE_UNAVAILABLE");
  }
}

export async function retryQaRun(input: {
  actor: VerifiedPlatformActor;
  runId: string;
  idempotencyKey: string;
}) {
  await requireQaPermission(input.actor, "manage");
  const original = await withQaPlatformTransaction(input.actor, (transaction) =>
    transaction.qaTestRun.findUnique({ where: { id: input.runId } }),
  );
  if (!original) throw new QaControlCenterError("The requested run does not exist.", 404, "RUN_NOT_FOUND");
  if (!terminalStatuses.includes(original.status))
    throw new QaControlCenterError("Only a finished, blocked, or interrupted run can be retried.", 409, "RUN_NOT_TERMINAL");
  if (original.retryCount >= 2)
    throw new QaControlCenterError("This run has reached the two-retry limit.", 409, "RETRY_LIMIT_REACHED");
  await requireQaExecutionEnvironment();

  return startQaRunWithParent({
    actor: input.actor,
    profileId: original.profileId,
    idempotencyKey: input.idempotencyKey,
    parentRunId: original.id,
    retryCount: original.retryCount + 1,
  });
}

async function startQaRunWithParent(input: {
  actor: VerifiedPlatformActor;
  profileId: string;
  idempotencyKey: string;
  parentRunId: string;
  retryCount: number;
}) {
  const profile = getQaExecutionProfile(input.profileId);
  if (!profile) throw new QaControlCenterError("The original profile is no longer approved.", 409, "PROFILE_NOT_APPROVED");
  const existing = await withQaPlatformTransaction(input.actor, (transaction) =>
    transaction.qaTestRun.findUnique({ where: { idempotencyKey: input.idempotencyKey } }),
  );
  if (existing) {
    if (existing.profileId !== input.profileId || existing.parentRunId !== input.parentRunId)
      throw new QaControlCenterError("This idempotency key is already assigned to another run.", 409, "IDEMPOTENCY_KEY_REUSED");
    return { run: existing, alreadyCreated: true };
  }
  let run;
  try {
    run = await createRunRecord(input);
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      const duplicate = await withQaPlatformTransaction(input.actor, (transaction) =>
        transaction.qaTestRun.findUnique({ where: { idempotencyKey: input.idempotencyKey } }),
      );
      if (duplicate) return { run: duplicate, alreadyCreated: true };
      throw new QaControlCenterError("A run for this profile is already active. Wait for it to finish before retrying.", 409, "RUN_ALREADY_ACTIVE");
    }
    throw error;
  }
  try {
    await enqueueQaRun({ runId: run.id, actor: input.actor });
    return { run, alreadyCreated: false };
  } catch {
    await appendQaRunEvent({
      actor: input.actor,
      runId: run.id,
      stage: "BLOCKED",
      eventType: "QUEUE_UNAVAILABLE",
      message: "The dedicated QA queue could not accept this retry.",
      runUpdate: { status: "BLOCKED", executionLockKey: null, finishedAt: new Date(), pendingTests: 0 },
    });
    throw new QaControlCenterError("The dedicated QA queue is unavailable. No test process was started.", 503, "QA_QUEUE_UNAVAILABLE");
  }
}

export async function cancelQaRun(input: { actor: VerifiedPlatformActor; runId: string }) {
  await requireQaPermission(input.actor, "manage");
  const run = await withQaPlatformTransaction(input.actor, (transaction) =>
    transaction.qaTestRun.findUnique({ where: { id: input.runId } }),
  );
  if (!run) throw new QaControlCenterError("The requested run does not exist.", 404, "RUN_NOT_FOUND");
  if (terminalStatuses.includes(run.status))
    throw new QaControlCenterError("This run has already finished.", 409, "RUN_NOT_ACTIVE");

  if (run.status === "QUEUED") {
    const event = await appendQaRunEvent({
      actor: input.actor,
      runId: run.id,
      stage: "CANCELLED",
      eventType: "RUN_CANCELLED",
      message: "Queued run cancelled before test execution started.",
      runUpdate: {
        status: "CANCELLED",
        executionLockKey: null,
        cancelRequestedAt: new Date(),
        finishedAt: new Date(),
        durationMs: 0,
        pendingTests: 0,
      },
    });
    await auditQaRunAction(input.actor, run.id, "QA_RUN_CANCELLED");
    return event;
  }
  const event = await appendQaRunEvent({
    actor: input.actor,
    runId: run.id,
    stage: "CANCEL_REQUESTED",
    eventType: "CANCEL_REQUESTED",
    message: "Graceful cancellation requested. The worker will stop after the active test returns.",
    runUpdate: { status: "CANCEL_REQUESTED", cancelRequestedAt: new Date() },
  });
  await auditQaRunAction(input.actor, run.id, "QA_RUN_CANCEL_REQUESTED");
  return event;
}

export async function listQaRuns(input: {
  actor: VerifiedPlatformActor;
  page: number;
  pageSize: number;
  status?: string;
  profileId?: string;
}) {
  await requireQaPermission(input.actor, "view");
  return withQaPlatformTransaction(input.actor, async (transaction) => {
    const where = {
      ...(input.status ? { status: input.status } : {}),
      ...(input.profileId ? { profileId: input.profileId } : {}),
    };
    const [items, total] = await Promise.all([
      transaction.qaTestRun.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: input.page * input.pageSize,
        take: input.pageSize,
        select: { id: true, runKey: true, profileId: true, profileName: true, executionType: true, status: true, stage: true, sourceRevision: true, buildIdentifier: true, parentRunId: true, retryCount: true, expectedTests: true, completedTests: true, passedTests: true, failedTests: true, skippedTests: true, blockedTests: true, flakyTests: true, pendingTests: true, currentSuite: true, currentTest: true, currentModule: true, currentRole: true, startedAt: true, finishedAt: true, durationMs: true, createdAt: true, workerHeartbeatAt: true },
      }),
      transaction.qaTestRun.count({ where }),
    ]);
    return { items, total, page: input.page, pageSize: input.pageSize };
  });
}

export async function getQaRun(input: { actor: VerifiedPlatformActor; runId: string }) {
  await requireQaPermission(input.actor, "view");
  return withQaPlatformTransaction(input.actor, async (transaction) => {
    const run = await transaction.qaTestRun.findUnique({
      where: { id: input.runId },
      select: {
        events: { orderBy: { sequence: "desc" }, take: 100, select: { id: true, sequence: true, stage: true, eventType: true, message: true, metadata: true, createdAt: true } },
        results: { orderBy: { createdAt: "desc" }, take: 100, select: { id: true, testKey: true, testName: true, testType: true, status: true, roleKey: true, moduleKey: true, route: true, browser: true, deviceProfile: true, durationMs: true, attempt: true, flaky: true, failureType: true, expected: true, actual: true, failureMessage: true, assertion: true, sanitizedStack: true, sourceFile: true, sourceLine: true, startedAt: true, finishedAt: true, createdAt: true } },
        artifacts: { orderBy: { createdAt: "desc" }, take: 100, select: { id: true, artifactKey: true, artifactType: true, contentType: true, sizeBytes: true, sha256: true, createdAt: true } },
        id: true, runKey: true, profileId: true, profileName: true, executionType: true, status: true, stage: true, sourceRevision: true, buildIdentifier: true, parentRunId: true, retryCount: true, expectedTests: true, completedTests: true, passedTests: true, failedTests: true, skippedTests: true, blockedTests: true, flakyTests: true, pendingTests: true, currentSuite: true, currentTest: true, currentModule: true, currentRole: true, startedAt: true, finishedAt: true, durationMs: true, resourceProfile: true, lastEventSequence: true, createdAt: true, workerHeartbeatAt: true, cancelRequestedAt: true,
      },
    });
    if (!run) throw new QaControlCenterError("The requested run does not exist.", 404, "RUN_NOT_FOUND");
    return { ...run, artifacts: run.artifacts.map((artifact) => ({ ...artifact, sizeBytes: artifact.sizeBytes.toString() })) };
  });
}

export async function getQaRunStatus(input: { actor: VerifiedPlatformActor; runId: string }) {
  await requireQaPermission(input.actor, "view");
  return withQaPlatformTransaction(input.actor, async (transaction) => {
    const run = await transaction.qaTestRun.findUnique({
      where: { id: input.runId },
      select: { id: true, runKey: true, profileId: true, profileName: true, status: true, stage: true, expectedTests: true, completedTests: true, passedTests: true, failedTests: true, skippedTests: true, blockedTests: true, pendingTests: true, currentSuite: true, currentTest: true, currentModule: true, currentRole: true, startedAt: true, createdAt: true, workerHeartbeatAt: true, cancelRequestedAt: true, lastEventSequence: true },
    });
    if (!run) throw new QaControlCenterError("The requested run does not exist.", 404, "RUN_NOT_FOUND");
    return run;
  });
}

export async function getQaRunEvents(input: {
  actor: VerifiedPlatformActor;
  runId: string;
  afterSequence: number;
}) {
  await requireQaPermission(input.actor, "view");
  return withQaPlatformTransaction(input.actor, async (transaction) => {
    const run = await transaction.qaTestRun.findUnique({ where: { id: input.runId }, select: { id: true } });
    if (!run) throw new QaControlCenterError("The requested run does not exist.", 404, "RUN_NOT_FOUND");
    return transaction.qaExecutionEvent.findMany({
      where: { runId: input.runId, sequence: { gt: input.afterSequence } },
      orderBy: { sequence: "asc" },
      take: 100,
    });
  });
}

export async function compareQaRuns(input: { actor: VerifiedPlatformActor; beforeRunId: string; afterRunId: string }) {
  await requireQaPermission(input.actor, "view");
  if (input.beforeRunId === input.afterRunId)
    throw new QaControlCenterError("Choose two different QA runs to compare.", 400, "SAME_RUN_COMPARISON");
  return withQaPlatformTransaction(input.actor, async (transaction) => {
    const runs = await transaction.qaTestRun.findMany({
      where: { id: { in: [input.beforeRunId, input.afterRunId] } },
      select: { id: true, runKey: true, profileId: true, profileName: true, status: true, sourceRevision: true, createdAt: true,
        results: { orderBy: { testKey: "asc" }, take: 10_001, select: { testKey: true, testName: true, status: true } } },
    });
    const before = runs.find((run) => run.id === input.beforeRunId);
    const after = runs.find((run) => run.id === input.afterRunId);
    if (!before || !after) throw new QaControlCenterError("Both requested QA runs must exist.", 404, "RUN_NOT_FOUND");
    const differences = compareQaResults(
      toComparableResults(before.results.slice(0, 10_000)),
      toComparableResults(after.results.slice(0, 10_000)),
    );
    return {
      before: { id: before.id, runKey: before.runKey, profileId: before.profileId, profileName: before.profileName, status: before.status, sourceRevision: before.sourceRevision, createdAt: before.createdAt },
      after: { id: after.id, runKey: after.runKey, profileId: after.profileId, profileName: after.profileName, status: after.status, sourceRevision: after.sourceRevision, createdAt: after.createdAt },
      sameRevision: Boolean(before.sourceRevision && before.sourceRevision === after.sourceRevision),
      truncated: before.results.length > 10_000 || after.results.length > 10_000,
      ...differences,
    };
  });
}
