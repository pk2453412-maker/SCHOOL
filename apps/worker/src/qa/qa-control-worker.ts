import "server-only";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Worker, type Job } from "bullmq";
import Redis from "ioredis";
import { getPrismaClient } from "@arclivo/database/client";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { requireQaPermission, withQaPlatformTransaction } from "../../../web/src/server/qa/control-center/qa-access";
import { requireQaExecutionEnvironment } from "../../../web/src/server/qa/control-center/qa-environment";
import type { QaQueueJobPayload, QaRunJobPayload, QaScheduledJobPayload } from "../../../web/src/server/qa/control-center/queue";
import { getQaExecutionProfile } from "../../../web/src/server/qa/control-center/profile-registry";
import { appendQaRunEvent } from "../../../web/src/server/qa/control-center/run-events";
import { startQaRun } from "../../../web/src/server/qa/control-center/runs.service";
import { stableQaScheduleOccurrenceKey } from "../../../web/src/server/qa/control-center/schedule-registry";
import { classifyQaFailure, stableQaFailureKey } from "../../../web/src/server/qa/control-center/failure-classification";
import { getQaFeatureKeyForModule, planQaChanges } from "../../../web/src/server/qa/control-center/change-selection";
import { writeQaNotification } from "../../../web/src/server/qa/control-center/notifications";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../");
const queueName = "arclivo-qa-control-runs";
const terminalStatuses = new Set([
  "COMPLETED",
  "COMPLETED_WITH_FAILURES",
  "CANCELLED",
  "BLOCKED",
  "INTERRUPTED",
  "FAILED",
]);
const jobSchema = {
  runId: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  actorId: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
};
let activeTestProcess: ReturnType<typeof spawn> | null = null;
let shutdownRequested = false;

interface QaRunnerEvent {
  type: "MODULE_STARTED" | "TEST_STARTED" | "TEST_RESULT";
  id?: string;
  name?: string;
  state?: "passed" | "failed" | "skipped" | "pending";
  flaky?: boolean;
  durationMs?: number;
  file?: string | null;
  line?: number | null;
  failureMessage?: string;
  at?: string;
}

function assertSafeWorkerConfiguration() {
  if (process.env.NODE_ENV === "production")
    throw new Error("The QA worker must run as a separate non-production process.");
  if (process.env.ARCLIVO_QA_WORKER_ENABLED !== "true")
    throw new Error("Set ARCLIVO_QA_WORKER_ENABLED=true only in the isolated QA worker process.");
  if (process.env.ARCLIVO_QA_ENABLED !== "true")
    throw new Error("The isolated QA worker requires ARCLIVO_QA_ENABLED=true.");
}

function cleanText(value: unknown, limit = 1_200): string {
  return String(value ?? "")
    .replace(/https?:\/\/[^\s/@:]+:[^\s/@]+@[^\s]+/gi, "https://[REDACTED]@host")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [REDACTED]")
    .replace(/\b(password|passwd|secret|token|authorization|api[_-]?key)(\s*[:=]\s*)[^\s,;]+/gi, "$1$2[REDACTED]")
    .replace(/[\r\n\t]+/g, " ")
    .slice(0, limit);
}

function safeSourceFile(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = value.replaceAll("\\", "/");
  if (normalized.startsWith("/") || normalized.split("/").includes("..")) return null;
  return normalized.slice(0, 500);
}

function mapResultStatus(state: QaRunnerEvent["state"]): "PASSED" | "FAILED" | "SKIPPED" | "PENDING" {
  if (state === "passed") return "PASSED";
  if (state === "failed") return "FAILED";
  if (state === "skipped") return "SKIPPED";
  return "PENDING";
}

async function recordFailedResultAsBug(input: {
  transaction: Prisma.TransactionClient;
  actor: VerifiedPlatformActor;
  runId: string;
  profileId: string;
  resultId: string;
  testKey: string;
  testName: string;
  failureMessage: string;
  failureType: ReturnType<typeof classifyQaFailure>["failureType"];
  failureConfidence: ReturnType<typeof classifyQaFailure>["confidence"];
  sourceFile: string | null;
}) {
  const run = await input.transaction.qaTestRun.findUnique({ where: { id: input.runId }, select: { sourceRevision: true, buildIdentifier: true, environmentId: true, triggeredByUserId: true } });
  if (!run) return;
  const stableFailureKey = stableQaFailureKey(input.testKey, input.failureType);
  const bugKey = `QA-${stableFailureKey.slice(0, 16).toUpperCase()}`;
  const profile = getQaExecutionProfile(input.profileId);
  const classification = input.failureType === "APPLICATION_DEFECT"
    ? profile?.testType === "DOCUMENT" ? "DATA" : profile?.testType === "VISUAL_FOUNDATION" ? "VISUAL" : profile?.testType === "ACCESSIBILITY_SOURCE" ? "ACCESSIBILITY" : "FUNCTIONAL"
    : new Set<string>(["DEPENDENCY_FAILURE", "ENVIRONMENT_FAILURE", "MISSING_CONFIGURATION", "RESOURCE_EXHAUSTION"]).has(input.failureType) ? "ENVIRONMENT" : "UNKNOWN";
  const moduleKey = input.sourceFile ? planQaChanges([input.sourceFile]).affectedModules[0] ?? null : null;
  const existing = await input.transaction.qaBug.findUnique({ where: { stableFailureKey } });
  let bugId: string;
  if (existing) {
    bugId = existing.id;
    const reopened = existing.status === "RESOLVED";
    const relatedTestKeys = [...new Set([...existing.relatedTestKeys, input.testKey])].slice(0, 100);
    await input.transaction.qaBug.update({
      where: { id: existing.id },
      data: {
        occurrenceCount: { increment: 1 },
        lastDetectedAt: new Date(),
        lastDetectedBuild: run.buildIdentifier ?? run.sourceRevision,
        relatedTestKeys,
        ...(reopened ? { status: "REOPENED", resolutionNotes: "Automatically reopened after the same stable test failure occurred again." } : {}),
        updatedByUserId: input.actor.userId,
      },
    });
  } else {
    const created = await input.transaction.qaBug.create({
      data: {
        bugKey,
        title: `${input.testName} failed`.slice(0, 240),
        description: `Automatically grouped QA failure. Classification is provisional and requires human review.\n\n${input.failureMessage}`.slice(0, 8_000),
        severity: "P2",
        priority: "P2",
        classification,
        failureType: input.failureType,
        stableFailureKey,
        moduleKey,
        relatedTestKeys: [input.testKey],
        firstDetectedBuild: run.buildIdentifier ?? run.sourceRevision,
        lastDetectedBuild: run.buildIdentifier ?? run.sourceRevision,
        createdByUserId: input.actor.userId,
        updatedByUserId: input.actor.userId,
      },
      select: { id: true },
    });
    bugId = created.id;
    await input.transaction.auditLog.create({
      data: { actorId: input.actor.userId, action: "QA_BUG_AUTO_DETECTED", entityType: "QaBug", entityId: bugId, metadata: { bugKey, failureType: input.failureType, confidence: input.failureConfidence, testKey: input.testKey } },
    });
  }
  await input.transaction.qaBugOccurrence.create({
    data: {
      bugId,
      runId: input.runId,
      resultId: input.resultId,
      evidence: { testKey: input.testKey, profileId: input.profileId, failureType: input.failureType, confidence: input.failureConfidence, sourceFile: input.sourceFile },
    },
  });
  if (existing && existing.occurrenceCount >= 1) {
    await writeQaNotification(input.transaction, {
      eventKey: `recurring-issue:${existing.id}:${input.runId}`,
      targetUserId: run.triggeredByUserId,
      runId: input.runId,
      category: "RECURRING_ISSUE",
      severity: existing.severity === "P0" || existing.severity === "P1" ? "CRITICAL" : "WARNING",
      title: `Recurring QA issue: ${existing.bugKey}`,
      message: `The same test failure occurred again. This is occurrence ${existing.occurrenceCount + 1}; review the new evidence and any prior repair history.`,
    });
  }
  if (run.sourceRevision) {
    const previousPass = await input.transaction.qaTestResult.findFirst({
      where: { testKey: input.testKey, status: "PASSED", runId: { not: input.runId }, run: { is: { profileId: input.profileId, environmentId: run.environmentId, sourceRevision: { not: run.sourceRevision } } } },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    });
    if (previousPass) {
      await writeQaNotification(input.transaction, {
        eventKey: `regression:${input.runId}:${input.testKey}`,
        targetUserId: run.triggeredByUserId,
        runId: input.runId,
        category: "REGRESSION",
        severity: "ERROR",
        title: `Regression detected: ${input.testName}`,
        message: `Test ${input.testKey} passed on an earlier source revision and failed in ${input.profileId} on the current build. Review the test evidence and linked QA issue.`,
      });
    }
  }
}

async function appendFileEvents(filePath: string, offset: number, carry: string) {
  let handle;
  try {
    handle = await fs.open(filePath, "r");
  } catch {
    return { events: [] as QaRunnerEvent[], offset, carry };
  }
  const chunks: Buffer[] = [];
  const buffer = Buffer.alloc(32 * 1024);
  let nextOffset = offset;
  try {
    while (true) {
      const result = await handle.read(buffer, 0, buffer.length, nextOffset);
      if (result.bytesRead === 0) break;
      chunks.push(Buffer.from(buffer.subarray(0, result.bytesRead)));
      nextOffset += result.bytesRead;
    }
  } finally {
    await handle.close();
  }
  if (chunks.length === 0) return { events: [] as QaRunnerEvent[], offset: nextOffset, carry };
  const lines = `${carry}${Buffer.concat(chunks).toString("utf8")}`.split("\n");
  const nextCarry = lines.pop() ?? "";
  const events: QaRunnerEvent[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      const event = JSON.parse(line) as QaRunnerEvent;
      if (["MODULE_STARTED", "TEST_STARTED", "TEST_RESULT"].includes(event.type)) events.push(event);
    } catch {
      // A partial or malformed reporter line is ignored and never shown in the dashboard.
    }
  }
  return { events, offset: nextOffset, carry: nextCarry };
}

async function updateCurrentTest(actor: VerifiedPlatformActor, runId: string, event: QaRunnerEvent) {
  const file = safeSourceFile(event.file);
  await withQaPlatformTransaction(actor, (transaction) =>
    transaction.qaTestRun.update({
      where: { id: runId },
      data: {
        currentSuite: file,
        currentTest: event.type === "TEST_STARTED" ? cleanText(event.name, 500) : null,
        currentModule: null,
        currentRole: null,
        workerHeartbeatAt: new Date(),
      },
      select: { id: true },
    }),
  );
}

async function saveTestResult(input: {
  actor: VerifiedPlatformActor;
  runId: string;
  profileId: string;
  event: QaRunnerEvent;
}) {
  const status = mapResultStatus(input.event.state);
  const sourceFile = safeSourceFile(input.event.file);
  const stableSeed = `${input.profileId}:${sourceFile ?? "unknown"}:${input.event.line ?? "no-line"}:${input.event.name ?? "Unnamed test"}`;
  const testKey = `vitest.${createHash("sha256").update(stableSeed).digest("hex").slice(0, 32)}`;
  const failureMessage = status === "FAILED" ? cleanText(input.event.failureMessage || "The approved test failed without a sanitized error summary.", 1_200) : null;
  const failureClassification = failureMessage ? classifyQaFailure(failureMessage, Boolean(input.event.flaky)) : null;
  const durationMs = Math.max(0, Math.min(86_400_000, Math.round(input.event.durationMs ?? 0)));
  const moduleKey = sourceFile ? planQaChanges([sourceFile]).affectedModules[0] ?? null : null;
  const featureKey = getQaFeatureKeyForModule(moduleKey);

  return withQaPlatformTransaction(input.actor, async (transaction) => {
    const existing = await transaction.qaTestResult.findUnique({
      where: { runId_testKey_attempt: { runId: input.runId, testKey, attempt: 1 } },
      select: { id: true },
    });
    if (existing) return null;
    const savedResult = await transaction.qaTestResult.create({
      data: {
        runId: input.runId,
        testKey,
        testName: cleanText(input.event.name ?? "Unnamed test", 500),
        testType: getQaExecutionProfile(input.profileId)?.testType ?? "UNKNOWN",
        status,
        durationMs,
        moduleKey,
        featureKey,
        attempt: 1,
        flaky: Boolean(input.event.flaky),
        failureType: failureClassification?.failureType ?? null,
        failureMessage,
        sourceFile,
        sourceLine: Number.isInteger(input.event.line) && input.event.line! > 0 ? input.event.line : null,
        finishedAt: new Date(),
        metadata: { profileId: input.profileId },
      },
      select: { id: true },
    });

    if (status === "FAILED" && failureMessage && failureClassification) {
      await recordFailedResultAsBug({
        transaction,
        actor: input.actor,
        runId: input.runId,
        profileId: input.profileId,
        resultId: savedResult.id,
        testKey,
        testName: cleanText(input.event.name ?? "Unnamed test", 500),
        failureMessage,
        failureType: failureClassification.failureType,
        failureConfidence: failureClassification.confidence,
        sourceFile,
      });
    }

    const run = await transaction.qaTestRun.update({
      where: { id: input.runId },
      data: {
        completedTests: { increment: 1 },
        ...(status === "PASSED" ? { passedTests: { increment: 1 } } : {}),
        ...(status === "FAILED" ? { failedTests: { increment: 1 } } : {}),
        ...(status === "SKIPPED" ? { skippedTests: { increment: 1 } } : {}),
        ...(status === "PENDING" ? { pendingTests: { increment: 1 } } : {}),
        ...(input.event.flaky ? { flakyTests: { increment: 1 } } : {}),
        currentTest: null,
        workerHeartbeatAt: new Date(),
        lastEventSequence: { increment: 1 },
      },
      select: { lastEventSequence: true },
    });
    await transaction.qaExecutionEvent.create({
      data: {
        runId: input.runId,
        sequence: run.lastEventSequence,
        stage: "EXECUTING",
        eventType: status === "FAILED" ? "TEST_FAILED" : "TEST_COMPLETED",
        message: `${status}: ${cleanText(input.event.name ?? "Unnamed test", 360)}`,
        metadata: { testKey, status, durationMs, sourceFile },
      },
    });
    return testKey;
  });
}

async function runChild(input: {
  executable: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  timeoutMs: number;
}) {
  return new Promise<{ code: number | null; signal: NodeJS.Signals | null; stderr: string }>((resolve, reject) => {
    const child = spawn(input.executable, input.args, {
      cwd: input.cwd,
      env: input.env,
      windowsHide: true,
      shell: false,
      stdio: ["ignore", "ignore", "pipe"],
    });
    let stderr = "";
    let settled = false;
    const timeout = setTimeout(() => child.kill("SIGTERM"), input.timeoutMs);
    child.stderr.on("data", (chunk: Buffer) => {
      stderr = `${stderr}${chunk.toString("utf8")}`.slice(-4_000);
    });
    child.once("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(error);
    });
    child.once("close", (code, signal) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve({ code, signal, stderr: cleanText(stderr, 4_000) });
    });
  });
}

async function verifyQaIsolation(environment: Awaited<ReturnType<typeof requireQaExecutionEnvironment>>) {
  const script = path.join(repoRoot, "packages/database/scripts/verify-qa-isolation.mjs");
  const env = {
    ...process.env,
    ARCLIVO_QA_ENABLED: "true",
    ARCLIVO_QA_DATABASE_URL: environment.databaseUrl,
    ARCLIVO_QA_QUEUE_REDIS_URL: environment.redisUrl,
    DATABASE_URL: environment.databaseUrl,
    REDIS_URL: environment.redisUrl,
    QA_BASE_URL: environment.baseUrl,
    STORAGE_ROOT: "storage/qa",
  };
  return runChild({ executable: process.execPath, args: [script], cwd: repoRoot, env, timeoutMs: 15_000 });
}

async function runApprovedProfile(input: {
  actor: VerifiedPlatformActor;
  runId: string;
  runKey: string;
  profileId: string;
  startedAt: number;
}) {
  const profile = getQaExecutionProfile(input.profileId);
  if (!profile) throw new Error("Approved test profile is no longer in the registry.");
  const environment = await requireQaExecutionEnvironment();
  const isolationCheck = await verifyQaIsolation(environment);
  if (isolationCheck.code !== 0) {
    await withQaPlatformTransaction(input.actor, async (transaction) => {
      await transaction.qaTestResult.create({
        data: {
          runId: input.runId,
          testKey: "environment.isolation",
          testName: "QA isolation verification",
          testType: "ENVIRONMENT",
          status: "BLOCKED",
          failureType: "ENVIRONMENT",
          failureMessage: isolationCheck.stderr || "The isolated database, Redis, application, or storage check failed.",
          attempt: 1,
        },
      });
    });
    await appendQaRunEvent({
      actor: input.actor,
      runId: input.runId,
      stage: "BLOCKED",
      eventType: "ISOLATION_REJECTED",
      message: "QA isolation verification failed. The approved test process was not launched.",
      runUpdate: {
        status: "BLOCKED",
        blockedTests: 1,
        completedTests: 1,
        expectedTests: 1,
        pendingTests: 0,
        executionLockKey: null,
        finishedAt: new Date(),
        durationMs: Date.now() - input.startedAt,
      },
    });
    return;
  }

  await appendQaRunEvent({
    actor: input.actor,
    runId: input.runId,
    stage: "EXECUTING",
    eventType: "PROFILE_STARTED",
    message: `Isolation passed. Starting approved QA profile ${profile.id}.`,
    runUpdate: { status: "EXECUTING" },
  });

  const runRoot = path.join(repoRoot, "artifacts/qa/runs", input.runKey);
  const eventFile = path.join(runRoot, "qa-results/runner-events.jsonl");
  await fs.mkdir(path.dirname(eventFile), { recursive: true });
  await fs.writeFile(eventFile, "", { flag: "wx" }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "EEXIST") throw error;
  });
  const vitestPath = path.join(repoRoot, "node_modules/vitest/vitest.mjs");
  const reporterPath = path.join(repoRoot, "apps/worker/src/qa/vitest-live-reporter.mjs");
  const childEnv: NodeJS.ProcessEnv = {
    ...process.env,
    ARCLIVO_QA_ENABLED: "true",
    ARCLIVO_QA_DATABASE_URL: environment.databaseUrl,
    ARCLIVO_QA_QUEUE_REDIS_URL: environment.redisUrl,
    DATABASE_URL: environment.databaseUrl,
    REDIS_URL: environment.redisUrl,
    QA_BASE_URL: environment.baseUrl,
    STORAGE_ROOT: "storage/qa",
    QA_RUN_ID: input.runKey,
  };
  const child = spawn(
    process.execPath,
    [vitestPath, "run", "--config", profile.configPath, "--reporter", reporterPath, "--maxWorkers=2"],
    { cwd: repoRoot, env: childEnv, windowsHide: true, shell: false, stdio: ["ignore", "ignore", "pipe"] },
  );
  activeTestProcess = child;
  let stderr = "";
  child.stderr.on("data", (chunk: Buffer) => {
    stderr = `${stderr}${chunk.toString("utf8")}`.slice(-4_000);
  });
  const closePromise = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code, signal) => resolve({ code, signal }));
  });

  let offset = 0;
  let carry = "";
  let cancelled = false;
  const executionTimeout = setTimeout(() => child.kill("SIGTERM"), Math.min(30, profile.expectedDurationMinutes + 5) * 60_000);
  executionTimeout.unref();
  const heartbeat = setInterval(() => {
    void withQaPlatformTransaction(input.actor, (transaction) =>
      transaction.qaTestRun.updateMany({
        where: { id: input.runId, status: { in: ["EXECUTING", "CANCEL_REQUESTED"] } },
        data: { workerHeartbeatAt: new Date() },
      }),
    ).catch(() => undefined);
  }, 10_000);
  heartbeat.unref();

  try {
    while (true) {
      const chunk = await appendFileEvents(eventFile, offset, carry);
      offset = chunk.offset;
      carry = chunk.carry;
      for (const event of chunk.events) {
        if (event.type === "TEST_RESULT") {
          await saveTestResult({ actor: input.actor, runId: input.runId, profileId: input.profileId, event });
        } else {
          await updateCurrentTest(input.actor, input.runId, event);
        }
      }

      const [cancellation, processStatus] = await Promise.all([
        withQaPlatformTransaction(input.actor, (transaction) =>
          transaction.qaTestRun.findUnique({ where: { id: input.runId }, select: { status: true, cancelRequestedAt: true } }),
        ),
        Promise.race([closePromise.then(() => true), new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 300))]),
      ]);
      if (cancellation?.cancelRequestedAt && !cancelled) {
        cancelled = true;
        child.kill("SIGINT");
      }
      if (processStatus) break;
    }
  } finally {
    clearInterval(heartbeat);
    clearTimeout(executionTimeout);
  }

  const childResult = await closePromise;
  if (activeTestProcess === child) activeTestProcess = null;
  const tail = await appendFileEvents(eventFile, offset, carry);
  for (const event of tail.events) {
    if (event.type === "TEST_RESULT")
      await saveTestResult({ actor: input.actor, runId: input.runId, profileId: input.profileId, event });
    else await updateCurrentTest(input.actor, input.runId, event);
  }

  if (childResult.signal === "SIGTERM" && !cancelled && childResult.code === null) {
    throw new Error("Approved QA test process exceeded its execution timeout.");
  }
  if (childResult.code !== 0 && childResult.signal && !cancelled) {
    throw new Error("Approved QA test process was interrupted.");
  }
  if (childResult.code !== 0 && stderr.trim()) {
    const safeMessage = cleanText(stderr, 1_200);
    await withQaPlatformTransaction(input.actor, async (transaction) => {
      const existing = await transaction.qaTestResult.findUnique({
        where: { runId_testKey_attempt: { runId: input.runId, testKey: "runner.exit", attempt: 1 } },
        select: { id: true },
      });
      if (existing) return;
      await transaction.qaTestResult.create({
        data: {
          runId: input.runId,
          testKey: "runner.exit",
          testName: "Approved test runner completion",
          testType: profile.testType,
          status: "BLOCKED",
          failureType: "ENVIRONMENT",
          failureMessage: safeMessage,
          attempt: 1,
        },
      });
      await transaction.qaTestRun.update({
        where: { id: input.runId },
        data: { completedTests: { increment: 1 }, blockedTests: { increment: 1 } },
      });
    });
  }

  await appendQaRunEvent({
    actor: input.actor,
    runId: input.runId,
    stage: "GENERATING",
    eventType: "ARTIFACT_COLLECTION_STARTED",
    message: "Collecting supported PDF and PNG files from the isolated run directory.",
  });
  await registerSafeArtifacts({ actor: input.actor, runId: input.runId, runRoot });

  const counts = await withQaPlatformTransaction(input.actor, (transaction) =>
    transaction.qaTestRun.findUniqueOrThrow({
      where: { id: input.runId },
      select: { failedTests: true, blockedTests: true, cancelRequestedAt: true },
    }),
  );
  const finalStatus = cancelled || counts.cancelRequestedAt
    ? "CANCELLED"
    : shutdownRequested
      ? "INTERRUPTED"
    : childResult.code === 0 && counts.failedTests === 0 && counts.blockedTests === 0
      ? "COMPLETED"
      : counts.failedTests > 0
        ? "COMPLETED_WITH_FAILURES"
        : counts.blockedTests > 0
          ? "BLOCKED"
          : "FAILED";
  await appendQaRunEvent({
    actor: input.actor,
    runId: input.runId,
    stage: finalStatus,
    eventType: finalStatus,
    message: finalStatus === "COMPLETED"
      ? "Approved QA profile completed successfully."
      : finalStatus === "COMPLETED_WITH_FAILURES"
        ? "Approved QA profile completed with failed test results."
      : finalStatus === "CANCELLED"
          ? "QA profile stopped after a cancellation request."
          : finalStatus === "INTERRUPTED"
            ? "QA worker shut down after preserving the results collected so far."
          : "QA profile ended without a complete passing result.",
    runUpdate: {
      status: finalStatus,
      executionLockKey: null,
      finishedAt: new Date(),
      durationMs: Date.now() - input.startedAt,
      pendingTests: 0,
      currentTest: null,
      workerHeartbeatAt: new Date(),
    },
  });
}

async function registerSafeArtifacts(input: { actor: VerifiedPlatformActor; runId: string; runRoot: string }) {
  const artifacts: Array<{
    artifactKey: string;
    artifactType: string;
    contentType: string;
    storageKey: string;
    sizeBytes: bigint;
    sha256: string;
  }> = [];
  let totalBytes = 0;
  let visited = 0;
  const visit = async (directory: string, depth: number): Promise<void> => {
    if (depth > 6 || visited >= 500) return;
    const entries = await fs.readdir(directory, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      if (visited >= 500) return;
      const absolute = path.join(directory, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) {
        await visit(absolute, depth + 1);
        continue;
      }
      if (!entry.isFile() || !/\.(pdf|png)$/i.test(entry.name)) continue;
      visited += 1;
      const realPath = await fs.realpath(absolute).catch(() => null);
      if (!realPath || !realPath.startsWith(`${path.resolve(input.runRoot)}${path.sep}`)) continue;
      const bytes = await fs.readFile(realPath).catch(() => null);
      if (!bytes || bytes.length === 0 || bytes.length > 32 * 1024 * 1024) continue;
      totalBytes += bytes.length;
      if (totalBytes > 128 * 1024 * 1024) return;
      const relative = path.relative(input.runRoot, realPath).replaceAll(path.sep, "/");
      const isPdf = relative.toLowerCase().endsWith(".pdf");
      artifacts.push({
        artifactKey: relative.slice(0, 180),
        artifactType: isPdf ? "DOCUMENT_PDF" : "DOCUMENT_PREVIEW",
        contentType: isPdf ? "application/pdf" : "image/png",
        storageKey: path.relative(repoRoot, realPath).replaceAll(path.sep, "/").slice(0, 500),
        sizeBytes: BigInt(bytes.length),
        sha256: createHash("sha256").update(bytes).digest("hex"),
      });
    }
  };
  await visit(input.runRoot, 0);
  if (artifacts.length === 0) return;
  await withQaPlatformTransaction(input.actor, async (transaction) => {
    for (const artifact of artifacts) {
      await transaction.qaArtifact.upsert({
        where: { runId_artifactKey: { runId: input.runId, artifactKey: artifact.artifactKey } },
        create: { runId: input.runId, ...artifact },
        update: {
          artifactType: artifact.artifactType,
          contentType: artifact.contentType,
          storageKey: artifact.storageKey,
          sizeBytes: artifact.sizeBytes,
          sha256: artifact.sha256,
        },
      });
    }
  });
}

async function processScheduledProfileJob(job: Job<QaScheduledJobPayload>) {
  const payload = job.data;
  if (!jobSchema.runId.test(payload.scheduleId) || !jobSchema.actorId.test(payload.actor?.userId ?? "")
    || !jobSchema.actorId.test(payload.actor?.platformMembershipId ?? "") || !getQaExecutionProfile(payload.profileId))
    throw new Error("Scheduled QA queue payload failed validation.");
  const actor: VerifiedPlatformActor = {
    userId: payload.actor.userId,
    platformMembershipId: payload.actor.platformMembershipId,
    twoFactorVerifiedAt: null,
  };
  const schedule = await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.findUnique({ where: { id: payload.scheduleId } }));
  if (!schedule || !schedule.enabled || schedule.profileId !== payload.profileId
    || schedule.ownerUserId !== actor.userId || schedule.ownerPlatformMembershipId !== actor.platformMembershipId) return;

  try {
    await requireQaPermission(actor, "manage");
    const activeRuns = await withQaPlatformTransaction(actor, (transaction) => transaction.qaTestRun.count({
      where: { status: { in: ["QUEUED", "PREPARING", "VALIDATING", "EXECUTING", "COLLECTING", "GENERATING", "CANCEL_REQUESTED"] } },
    }));
    if (activeRuns > 0) {
      await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.update({
        where: { id: schedule.id }, data: { lastTriggeredAt: new Date(), lastResult: "BLOCKED" },
      }));
      return;
    }
    const occurrenceKey = stableQaScheduleOccurrenceKey(schedule.id, job.id ?? `${Date.now()}`);
    const result = await startQaRun({
      actor,
      profileId: schedule.profileId,
      idempotencyKey: occurrenceKey,
      scheduleId: schedule.id,
    });
    await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.update({
      where: { id: schedule.id }, data: { lastTriggeredAt: new Date(), lastResult: result.run.status },
    }));
  } catch {
    await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.update({
      where: { id: schedule.id }, data: { lastTriggeredAt: new Date(), lastResult: "BLOCKED" },
    })).catch(() => undefined);
    if (schedule.notifyOnFailure) {
      await withQaPlatformTransaction(actor, (transaction) => writeQaNotification(transaction, {
        eventKey: `schedule-failed:${schedule.id}:${job.id ?? Date.now()}`,
        targetUserId: schedule.ownerUserId,
        category: "SCHEDULE_FAILED",
        severity: "ERROR",
        title: `Scheduled QA run was blocked: ${schedule.name}`,
        message: "The schedule could not start a verified isolated QA run. Check the QA environment and schedule history.",
      })).catch(() => undefined);
    }
  }
}

async function processQaJob(job: Job<QaQueueJobPayload>) {
  if ("scheduleId" in job.data) {
    await processScheduledProfileJob(job as Job<QaScheduledJobPayload>);
    return;
  }
  const payload = job.data as QaRunJobPayload;
  if (!jobSchema.runId.test(payload.runId) || !jobSchema.actorId.test(payload.actor?.userId ?? "") || !jobSchema.actorId.test(payload.actor?.platformMembershipId ?? ""))
    throw new Error("QA queue job payload failed validation.");
  const actor: VerifiedPlatformActor = {
    userId: payload.actor.userId,
    platformMembershipId: payload.actor.platformMembershipId,
    twoFactorVerifiedAt: null,
  };
  const run = await withQaPlatformTransaction(actor, (transaction) =>
    transaction.qaTestRun.findUnique({ where: { id: payload.runId } }),
  );
  if (!run || terminalStatuses.has(run.status)) return;
  if (
    run.triggeredByUserId !== actor.userId ||
    run.triggeredByPlatformMembershipId !== actor.platformMembershipId
  ) throw new Error("QA queue owner did not match its recorded run owner.");
  if (run.status !== "QUEUED") {
    await appendQaRunEvent({
      actor,
      runId: run.id,
      stage: "INTERRUPTED",
      eventType: "STALE_JOB_RECOVERY",
      message: "The queue recovered a run that had already started; it was stopped to prevent duplicate test execution.",
      runUpdate: { status: "INTERRUPTED", executionLockKey: null, finishedAt: new Date(), pendingTests: 0 },
    });
    return;
  }
  const startedAt = Date.now();
  try {
    await requireQaPermission(actor, "manage");
    await appendQaRunEvent({
      actor,
      runId: run.id,
      stage: "PREPARING",
      eventType: "WORKER_STARTED",
      message: "Dedicated QA worker accepted the approved run.",
      runUpdate: { status: "PREPARING", startedAt: new Date(), workerHeartbeatAt: new Date() },
    });
    await appendQaRunEvent({
      actor,
      runId: run.id,
      stage: "VALIDATING",
      eventType: "ISOLATION_VALIDATION_STARTED",
      message: "Rechecking PostgreSQL, Redis, application, and storage isolation before launching tests.",
      runUpdate: { status: "VALIDATING" },
    });
    await runApprovedProfile({
      actor,
      runId: run.id,
      runKey: run.runKey,
      profileId: run.profileId,
      startedAt,
    });
    if (run.scheduleId) {
      const finished = await withQaPlatformTransaction(actor, (transaction) => transaction.qaTestRun.findUnique({ where: { id: run.id }, select: { status: true } }));
      await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.updateMany({
        where: { id: run.scheduleId! }, data: { lastResult: finished?.status ?? "FAILED" },
      })).catch(() => undefined);
    }
    const finishedRun = await withQaPlatformTransaction(actor, (transaction) => transaction.qaTestRun.findUnique({ where: { id: run.id }, select: { status: true } }));
    const finishedStatus = finishedRun?.status ?? "FAILED";
    const failedRun = ["COMPLETED_WITH_FAILURES", "BLOCKED", "INTERRUPTED", "FAILED"].includes(finishedStatus);
    const scheduleForNotice = run.scheduleId
      ? await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.findUnique({ where: { id: run.scheduleId! }, select: { notifyOnFailure: true, name: true } }))
      : null;
    await withQaPlatformTransaction(actor, async (transaction) => {
      if (failedRun && (!scheduleForNotice || scheduleForNotice.notifyOnFailure)) {
        await writeQaNotification(transaction, {
          eventKey: `run-failed:${run.id}`,
          targetUserId: run.triggeredByUserId,
          runId: run.id,
          category: finishedStatus === "INTERRUPTED" ? "RUN_INTERRUPTED" : "RUN_FAILED",
          severity: "ERROR",
          title: finishedStatus === "INTERRUPTED"
            ? `QA run interrupted: ${run.profileName}`
            : scheduleForNotice ? `Scheduled QA run failed: ${scheduleForNotice.name}` : `QA run failed: ${run.profileName}`,
          message: `Run ${run.runKey} ended with ${finishedStatus}. Review its sanitized events, test failures, and associated issues.`,
        });
      }
      if (run.scheduleId) {
        await writeQaNotification(transaction, {
          eventKey: `schedule-complete:${run.id}`,
          targetUserId: run.triggeredByUserId,
          runId: run.id,
          category: "SCHEDULED_COMPLETE",
          severity: failedRun ? "WARNING" : "INFO",
          title: `Scheduled QA run finished: ${scheduleForNotice?.name ?? run.profileName}`,
          message: `Scheduled run ${run.runKey} finished with status ${finishedStatus}.`,
        });
      }
    }).catch(() => undefined);
  } catch (error) {
    const isIsolationBlocked = error instanceof Error && /isolation|QA environment|loopback|dedicated/i.test(error.message);
    const stage = isIsolationBlocked ? "BLOCKED" : "FAILED";
    const safeMessage = isIsolationBlocked
      ? "QA environment verification failed before test execution. Review isolated QA settings and rerun verification."
      : "The QA worker stopped before it could produce a complete result. See the sanitized run events for details.";
    await appendQaRunEvent({
      actor,
      runId: run.id,
      stage,
      eventType: isIsolationBlocked ? "ISOLATION_BLOCKED" : "WORKER_ERROR",
      message: safeMessage,
      runUpdate: {
        status: stage,
        executionLockKey: null,
        finishedAt: new Date(),
        durationMs: Date.now() - startedAt,
        pendingTests: 0,
      },
    }).catch(() => undefined);
    await withQaPlatformTransaction(actor, async (transaction) => {
      const existing = await transaction.qaTestResult.findUnique({
        where: { runId_testKey_attempt: { runId: run.id, testKey: "worker.incomplete", attempt: 1 } },
        select: { id: true },
      });
      if (existing) return;
      await transaction.qaTestResult.create({
        data: {
          runId: run.id,
          testKey: "worker.incomplete",
          testName: "QA worker completion",
          testType: "ENVIRONMENT",
          status: "BLOCKED",
          failureType: "ENVIRONMENT",
          failureMessage: safeMessage,
          attempt: 1,
        },
      });
      await transaction.qaTestRun.update({
        where: { id: run.id },
        data: { completedTests: { increment: 1 }, blockedTests: { increment: 1 } },
      });
    }).catch(() => undefined);
    if (run.scheduleId) {
      await withQaPlatformTransaction(actor, (transaction) => transaction.qaSchedule.updateMany({
        where: { id: run.scheduleId! }, data: { lastResult: stage },
      })).catch(() => undefined);
    }
    await withQaPlatformTransaction(actor, (transaction) => writeQaNotification(transaction, {
      eventKey: `run-failed:${run.id}`,
      targetUserId: run.triggeredByUserId,
      runId: run.id,
      category: "RUN_FAILED",
      severity: "ERROR",
      title: `QA run failed: ${run.profileName}`,
      message: `Run ${run.runKey} stopped before producing a complete result. Review its sanitized events and environment status.`,
    })).catch(() => undefined);
  }
}

function parseQueueRedisUrl(value: string) {
  const url = new URL(value);
  const loopback = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname);
  const index = Number(url.pathname.replace(/^\//, ""));
  if (!loopback || !Number.isInteger(index) || index < 1 || index > 15)
    throw new Error("The QA worker Redis connection must be loopback and use database 1 through 15.");
  if (process.env.REDIS_URL && process.env.REDIS_URL === value)
    throw new Error("The QA queue must not reuse the application Redis URL.");
}

async function main() {
  assertSafeWorkerConfiguration();
  const isolation = await requireQaExecutionEnvironment();
  parseQueueRedisUrl(isolation.redisUrl);
  const connection = new Redis(isolation.redisUrl, {
    lazyConnect: true,
    connectTimeout: 3_000,
    maxRetriesPerRequest: null,
    enableOfflineQueue: false,
  });
  connection.on("error", () => console.error("Dedicated QA worker Redis connection reported an error."));
  await connection.connect();
  if ((await connection.ping()) !== "PONG") throw new Error("The dedicated QA worker Redis probe failed.");
  const worker = new Worker<QaQueueJobPayload>(queueName, processQaJob, {
    connection,
    prefix: "arclivo:qa",
    concurrency: 1,
    lockDuration: 60_000,
    stalledInterval: 15_000,
    maxStalledCount: 1,
  });
  worker.on("error", () => console.error("Dedicated QA worker reported an error."));
  console.info("Dedicated QA worker is ready with concurrency 1.");

  const shutdown = async () => {
    shutdownRequested = true;
    activeTestProcess?.kill("SIGINT");
    const forceStop = setTimeout(() => activeTestProcess?.kill("SIGTERM"), 10_000);
    forceStop.unref();
    await worker.close().catch(() => undefined);
    clearTimeout(forceStop);
    await connection.quit().catch(() => connection.disconnect());
    await getPrismaClient().$disconnect().catch(() => undefined);
  };
  process.once("SIGINT", () => void shutdown().finally(() => process.exit(0)));
  process.once("SIGTERM", () => void shutdown().finally(() => process.exit(0)));
}

main().catch(() => {
  console.error("Dedicated QA worker could not start. Check its sanitized QA configuration status.");
  process.exitCode = 1;
});
