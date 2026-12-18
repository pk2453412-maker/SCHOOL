import "server-only";
import { randomUUID } from "node:crypto";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { requireQaPermission, QaControlCenterError, withQaPlatformTransaction } from "./qa-access";
import { discoverQaChangedFiles, planQaChanges, type QaExecutionLevel, type QaChangePlan } from "./change-selection";
import { startQaRun } from "./runs.service";
import { compareQaResults, type QaComparableResult, type QaResultStatus } from "./metrics";
import { getQaExecutionProfile } from "./profile-registry";
import { getQaRegistryInventory } from "./inventory";

const completedRunStatuses = ["COMPLETED", "COMPLETED_WITH_FAILURES"];
const allowedResultStatuses: QaResultStatus[] = ["PASSED", "FAILED", "SKIPPED", "BLOCKED", "PENDING"];

export async function getQaChangePlan(actor: VerifiedPlatformActor, input?: { baseSha?: string; headSha?: string; level?: QaExecutionLevel }) {
  await requireQaPermission(actor, "view");
  try {
    const changedFiles = await discoverQaChangedFiles(input);
    return planQaChanges(changedFiles, input?.level ?? "CHANGED_MODULE");
  } catch {
    throw new QaControlCenterError("Git changes could not be inspected in this runtime.", 503, "GIT_CHANGE_DISCOVERY_UNAVAILABLE");
  }
}

export async function queueQaChangePlan(actor: VerifiedPlatformActor, input?: { baseSha?: string; headSha?: string; level?: QaExecutionLevel }) {
  await requireQaPermission(actor, "manage");
  const plan = await getQaChangePlan(actor, input);
  if (plan.selectedProfileIds.length === 0)
    throw new QaControlCenterError("There are no changed files to test.", 409, "NO_CHANGED_FILES");
  if (!plan.levelAvailable)
    throw new QaControlCenterError("This execution level includes required suites that are not registered yet. No partial run was queued as a full level.", 409, "EXECUTION_LEVEL_UNAVAILABLE");
  const queued: Array<{ profileId: string; runId: string; runKey: string }> = [];
  const errors: Array<{ profileId: string; message: string }> = [];
  for (const profileId of plan.selectedProfileIds) {
    try {
      const result = await startQaRun({
        actor,
        profileId,
        idempotencyKey: randomUUID(),
        selection: plan as QaChangePlan,
      });
      queued.push({ profileId, runId: result.run.id, runKey: result.run.runKey });
    } catch (error) {
      errors.push({ profileId, message: error instanceof QaControlCenterError ? error.message : "The approved profile could not be queued." });
    }
  }
  if (queued.length === 0)
    throw new QaControlCenterError(errors[0]?.message ?? "No selected profile could be queued.", 503, "QA_CHANGE_PLAN_NOT_QUEUED");
  return { plan, queued, errors, partial: errors.length > 0 };
}

function asComparableResults(rows: Array<{ testKey: string; testName: string; status: string; durationMs: number }>): QaComparableResult[] {
  return rows.map((row) => {
    if (!allowedResultStatuses.includes(row.status as QaResultStatus))
      throw new QaControlCenterError("A stored result has an unsupported status.", 500, "INVALID_STORED_RESULT_STATUS");
    return { ...row, status: row.status as QaResultStatus };
  });
}

function durationChanges(previous: QaComparableResult[], current: QaComparableResult[]) {
  const before = new Map(previous.map((result) => [result.testKey, result]));
  return current.flatMap((result) => {
    const older = before.get(result.testKey);
    if (!older || typeof older.durationMs !== "number" || typeof result.durationMs !== "number" || older.durationMs <= 0) return [];
    const deltaMs = result.durationMs - older.durationMs;
    if (deltaMs === 0) return [];
    return [{ testKey: result.testKey, testName: result.testName, previousMs: older.durationMs, currentMs: result.durationMs, deltaMs, deltaPercent: deltaMs / older.durationMs }];
  });
}

export async function getQaRegressions(actor: VerifiedPlatformActor) {
  await requireQaPermission(actor, "view");
  return withQaPlatformTransaction(actor, async (transaction) => {
    const runs = await transaction.qaTestRun.findMany({
      where: { status: { in: completedRunStatuses } },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, runKey: true, profileId: true, profileName: true, executionType: true, environmentId: true, sourceRevision: true, buildIdentifier: true, status: true, createdAt: true },
    });
    const latestByProfile = new Map<string, (typeof runs)[number]>();
    const previousByLatest = new Map<string, (typeof runs)[number]>();
    for (const run of runs) {
      if (latestByProfile.has(run.profileId)) continue;
      latestByProfile.set(run.profileId, run);
      const previous = runs.find((candidate) => candidate.profileId === run.profileId
        && candidate.executionType === run.executionType
        && candidate.environmentId === run.environmentId
        && candidate.id !== run.id
        && candidate.createdAt < run.createdAt);
      if (previous) previousByLatest.set(run.id, previous);
    }

    const comparisons = await Promise.all([...latestByProfile.values()].map(async (current) => {
      const previous = previousByLatest.get(current.id);
      if (!previous) return { current, previous: null, comparable: false, reason: "No earlier completed run with the same profile and environment exists.", regression: null };
      const [beforeRows, afterRows] = await Promise.all([
        transaction.qaTestResult.findMany({ where: { runId: previous.id }, orderBy: { testKey: "asc" }, take: 5_001, select: { testKey: true, testName: true, status: true, durationMs: true } }),
        transaction.qaTestResult.findMany({ where: { runId: current.id }, orderBy: { testKey: "asc" }, take: 5_001, select: { testKey: true, testName: true, status: true, durationMs: true } }),
      ]);
      const before = asComparableResults(beforeRows.slice(0, 5_000));
      const after = asComparableResults(afterRows.slice(0, 5_000));
      return {
        current,
        previous,
        comparable: true,
        reason: current.sourceRevision === previous.sourceRevision ? "Same source revision; this comparison can expose retry inconsistency, not a new-code regression." : "Same profile and isolated environment; revisions are compared.",
        truncated: beforeRows.length > 5_000 || afterRows.length > 5_000,
        regression: { ...compareQaResults(before, after), durationChanges: durationChanges(before, after) },
      };
    }));
    return {
      generatedAt: new Date().toISOString(),
      comparisons,
      limitation: "Only equivalent recorded profiles and environments are compared. Visual, document, accessibility, and coverage regressions appear only when those results are attached to the run.",
    };
  });
}

function bucketKey(date: Date, groupBy: "day" | "week" | "month") {
  const value = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  if (groupBy === "week") value.setUTCDate(value.getUTCDate() - ((value.getUTCDay() + 6) % 7));
  if (groupBy === "month") value.setUTCDate(1);
  return value.toISOString().slice(0, 10);
}

export async function getQaQualityTrends(actor: VerifiedPlatformActor, input: {
  days: number; groupBy: "day" | "week" | "month"; profileId?: string; moduleKey?: string; roleKey?: string; buildIdentifier?: string;
}) {
  await requireQaPermission(actor, "view");
  if (input.profileId && !getQaExecutionProfile(input.profileId))
    throw new QaControlCenterError("The selected profile is not registered.", 400, "INVALID_PROFILE_FILTER");
  const inventory = getQaRegistryInventory();
  if (input.moduleKey && !inventory.modules.some((module) => module.key === input.moduleKey))
    throw new QaControlCenterError("The selected module is not in the current inventory.", 400, "INVALID_MODULE_FILTER");
  if (input.roleKey && !inventory.roles.some((role) => role.key === input.roleKey))
    throw new QaControlCenterError("The selected role is not in the current inventory.", 400, "INVALID_ROLE_FILTER");
  if (input.buildIdentifier && !/^[a-f0-9]{7,40}$/i.test(input.buildIdentifier))
    throw new QaControlCenterError("Build filters must be hexadecimal commit identifiers.", 400, "INVALID_BUILD_FILTER");
  const since = new Date(Date.now() - input.days * 86_400_000);
  const where = {
    createdAt: { gte: since },
    ...(input.moduleKey ? { moduleKey: input.moduleKey } : {}),
    ...(input.roleKey ? { roleKey: input.roleKey } : {}),
    run: { is: {
      ...(input.profileId ? { profileId: input.profileId } : {}),
      ...(input.buildIdentifier ? { sourceRevision: input.buildIdentifier } : {}),
    } },
  };
  return withQaPlatformTransaction(actor, async (transaction) => {
    const [results, snapshots] = await Promise.all([
      transaction.qaTestResult.findMany({ where, orderBy: { createdAt: "asc" }, take: 20_000, select: { status: true, durationMs: true, flaky: true, createdAt: true, run: { select: { profileId: true, sourceRevision: true } } } }),
      transaction.qaCoverageSnapshot.findMany({ where: { createdAt: { gte: since }, ...(input.buildIdentifier ? { sourceRevision: input.buildIdentifier } : {}) }, orderBy: { createdAt: "asc" }, take: 5_000, select: { category: true, coverageRatio: true, totalCount: true, coveredCount: true, sourceRevision: true, createdAt: true } }),
    ]);
    const buckets = new Map<string, { executed: number; passed: number; failed: number; skipped: number; blocked: number; flaky: number; durationMsTotal: number; sourceRevisions: Set<string> }>();
    for (const result of results) {
      const key = bucketKey(result.createdAt, input.groupBy);
      const bucket = buckets.get(key) ?? { executed: 0, passed: 0, failed: 0, skipped: 0, blocked: 0, flaky: 0, durationMsTotal: 0, sourceRevisions: new Set<string>() };
      if (["PASSED", "FAILED"].includes(result.status)) bucket.executed += 1;
      if (result.status === "PASSED") bucket.passed += 1;
      if (result.status === "FAILED") bucket.failed += 1;
      if (result.status === "SKIPPED") bucket.skipped += 1;
      if (result.status === "BLOCKED") bucket.blocked += 1;
      if (result.flaky) bucket.flaky += 1;
      bucket.durationMsTotal += result.durationMs;
      if (result.run.sourceRevision) bucket.sourceRevisions.add(result.run.sourceRevision);
      buckets.set(key, bucket);
    }
    const coverageByBucket = new Map<string, Array<{ category: string; ratio: number; sourceRevision: string | null }>>();
    for (const snapshot of snapshots) {
      const key = bucketKey(snapshot.createdAt, input.groupBy);
      const entries = coverageByBucket.get(key) ?? [];
      entries.push({ category: snapshot.category, ratio: snapshot.coverageRatio, sourceRevision: snapshot.sourceRevision });
      coverageByBucket.set(key, entries);
    }
    const series = [...new Set([...buckets.keys(), ...coverageByBucket.keys()])].sort().map((key) => {
      const bucket = buckets.get(key);
      const ratio = bucket && bucket.executed > 0 ? bucket.passed / bucket.executed : null;
      const coverage = coverageByBucket.get(key) ?? [];
      return {
        period: key,
        executedTests: bucket?.executed ?? 0,
        passed: bucket?.passed ?? 0,
        failed: bucket?.failed ?? 0,
        skipped: bucket?.skipped ?? 0,
        blocked: bucket?.blocked ?? 0,
        flaky: bucket?.flaky ?? 0,
        passRate: ratio,
        averageTestDurationMs: bucket && bucket.executed > 0 ? Math.round(bucket.durationMsTotal / bucket.executed) : null,
        sourceRevisions: bucket ? [...bucket.sourceRevisions] : [],
        codeCoverage: coverage.filter((item) => item.category === "CODE").at(-1)?.ratio ?? null,
        featureCoverage: coverage.filter((item) => item.category === "FEATURE").at(-1)?.ratio ?? null,
        roleCoverage: coverage.filter((item) => item.category === "ROLE").at(-1)?.ratio ?? null,
        moduleCoverage: coverage.filter((item) => item.category === "MODULE").at(-1)?.ratio ?? null,
        insufficientData: !bucket || bucket.executed < 2,
      };
    });
    return {
      generatedAt: new Date().toISOString(),
      filters: input,
      series,
      totalResults: results.length,
      truncated: results.length >= 20_000 || snapshots.length >= 5_000,
      dataState: series.length === 0 ? "INSUFFICIENT_DATA" : results.length < 2 ? "INSUFFICIENT_DATA" : "RECORDED",
      note: "Trends contain only persisted evidence. Missing runs and snapshots remain empty; no threshold is inferred from insufficient data.",
    };
  });
}

