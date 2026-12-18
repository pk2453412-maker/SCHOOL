import "server-only";
import { createHash } from "node:crypto";
import path from "node:path";
import fs from "node:fs/promises";
import { z } from "zod";
import type { Prisma } from "@arclivo/database/client";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { requireQaPermission, QaControlCenterError, withQaPlatformTransaction } from "./qa-access";
import { getQaRepositoryRoot } from "./qa-environment";
import { QA_BUG_STATUSES, canTransitionQaBug } from "./bug-workflow";
import { sanitizeQaText } from "./sanitization";
import { writeQaNotification } from "./notifications";

const uuid = z.string().uuid();
const severities = ["P0", "P1", "P2", "P3", "P4"] as const;
const bugStatuses = QA_BUG_STATUSES;
const classifications = ["FUNCTIONAL", "VISUAL", "ACCESSIBILITY", "SECURITY", "PERFORMANCE", "DATA", "ENVIRONMENT", "UNKNOWN"] as const;

async function auditQaAction(
  transaction: Prisma.TransactionClient,
  actor: VerifiedPlatformActor,
  action: string,
  entityType: string,
  entityId: string,
  metadata: Record<string, string | number | boolean | null>,
) {
  await transaction.auditLog.create({ data: { actorId: actor.userId, action, entityType, entityId, metadata } });
}

export const createBugSchema = z.object({
  title: z.string().trim().min(4).max(240),
  description: z.string().trim().min(8).max(8_000),
  severity: z.enum(severities),
  priority: z.enum(severities),
  classification: z.enum(classifications).default("UNKNOWN"),
  moduleKey: z.string().max(120).nullable().optional(),
  roleKey: z.string().max(80).nullable().optional(),
  featureKey: z.string().max(120).nullable().optional(),
  expected: z.string().max(2_000).nullable().optional(),
  actual: z.string().max(2_000).nullable().optional(),
  proposedRepairScope: z.string().max(2_000).nullable().optional(),
  testKey: z.string().max(180).nullable().optional(),
  runId: uuid.nullable().optional(),
  resultId: uuid.nullable().optional(),
});

export const updateBugSchema = z.object({
  status: z.enum(bugStatuses).optional(),
  severity: z.enum(severities).optional(),
  priority: z.enum(severities).optional(),
  resolutionNotes: z.string().trim().max(2_000).nullable().optional(),
  verificationRunId: uuid.optional(),
}).refine((value) => Object.keys(value).length > 0);

export async function listQaResults(actor: VerifiedPlatformActor, input: {
  runId?: string; status?: string; testType?: string; roleKey?: string; moduleKey?: string; browser?: string;
  deviceProfile?: string; search?: string; minDurationMs?: number; maxDurationMs?: number;
  from?: Date; to?: Date; severity?: string; page: number; pageSize: number;
}) {
  await requireQaPermission(actor, "view");
  return withQaPlatformTransaction(actor, async (transaction) => {
    const where = {
      ...(input.runId ? { runId: input.runId } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.testType ? { testType: input.testType } : {}),
      ...(input.roleKey ? { roleKey: input.roleKey } : {}),
      ...(input.moduleKey ? { moduleKey: input.moduleKey } : {}),
      ...(input.browser ? { browser: input.browser } : {}),
      ...(input.deviceProfile ? { deviceProfile: input.deviceProfile } : {}),
      ...(input.search ? { OR: [
        { testKey: { contains: input.search, mode: "insensitive" as const } },
        { testName: { contains: input.search, mode: "insensitive" as const } },
        { failureMessage: { contains: input.search, mode: "insensitive" as const } },
      ] } : {}),
      ...(input.minDurationMs !== undefined || input.maxDurationMs !== undefined ? { durationMs: { ...(input.minDurationMs !== undefined ? { gte: input.minDurationMs } : {}), ...(input.maxDurationMs !== undefined ? { lte: input.maxDurationMs } : {}) } } : {}),
      ...(input.from || input.to ? { createdAt: { ...(input.from ? { gte: input.from } : {}), ...(input.to ? { lte: input.to } : {}) } } : {}),
      ...(input.severity ? { bugOccurrences: { some: { bug: { is: { severity: input.severity } } } } } : {}),
    };
    const [items, total] = await Promise.all([
      transaction.qaTestResult.findMany({ where, orderBy: { createdAt: "desc" }, skip: input.page * input.pageSize, take: input.pageSize,
        select: { id: true, runId: true, testKey: true, testName: true, testType: true, status: true, roleKey: true, moduleKey: true, featureKey: true, route: true, browser: true, deviceProfile: true, durationMs: true, attempt: true, flaky: true, failureType: true, expected: true, actual: true, failureMessage: true, assertion: true, sanitizedStack: true, sourceFile: true, sourceLine: true, startedAt: true, finishedAt: true, createdAt: true } }),
      transaction.qaTestResult.count({ where }),
    ]);
    return { items, total, page: input.page, pageSize: input.pageSize };
  });
}

export async function listQaBugs(actor: VerifiedPlatformActor, input: { status?: string; severity?: string; page: number; pageSize: number }) {
  await requireQaPermission(actor, "view");
  return withQaPlatformTransaction(actor, async (transaction) => {
    const where = { ...(input.status ? { status: input.status } : {}), ...(input.severity ? { severity: input.severity } : {}) };
    const [items, total] = await Promise.all([
      transaction.qaBug.findMany({ where, orderBy: [{ severity: "asc" }, { updatedAt: "desc" }], skip: input.page * input.pageSize, take: input.pageSize,
        select: { id: true, bugKey: true, title: true, description: true, severity: true, priority: true, status: true, classification: true, failureType: true, stableFailureKey: true, firstDetectedBuild: true, lastDetectedBuild: true, moduleKey: true, roleKey: true, featureKey: true, expected: true, actual: true, proposedRepairScope: true, resolutionNotes: true, relatedTestKeys: true, occurrenceCount: true, firstDetectedAt: true, lastDetectedAt: true, createdAt: true, updatedAt: true } }),
      transaction.qaBug.count({ where }),
    ]);
    return { items, total, page: input.page, pageSize: input.pageSize };
  });
}

export async function createQaBug(actor: VerifiedPlatformActor, input: z.infer<typeof createBugSchema>) {
  await requireQaPermission(actor, "manage");
  const normalizedTitle = input.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const identity = `${input.classification}|${input.moduleKey ?? ""}|${input.roleKey ?? ""}|${input.testKey ?? normalizedTitle}`;
  const bugKey = `QA-${createHash("sha256").update(identity).digest("hex").slice(0, 16).toUpperCase()}`;
  return withQaPlatformTransaction(actor, async (transaction) => {
    let evidenceRunId = input.runId ?? null;
    let evidenceTestKey = input.testKey ?? null;
    if (input.resultId) {
      const result = await transaction.qaTestResult.findUnique({ where: { id: input.resultId }, select: { id: true, runId: true, status: true, testKey: true, testName: true, failureMessage: true } });
      if (!result || result.status !== "FAILED" || (input.runId && input.runId !== result.runId))
        throw new QaControlCenterError("A bug can only link to a failed QA result from the selected run.", 400, "INVALID_BUG_EVIDENCE");
      evidenceRunId = result.runId;
      evidenceTestKey = result.testKey;
    } else if (evidenceRunId) {
      const run = await transaction.qaTestRun.findUnique({ where: { id: evidenceRunId }, select: { id: true } });
      if (!run) throw new QaControlCenterError("The selected QA run does not exist.", 400, "INVALID_BUG_EVIDENCE");
    }
    const existing = await transaction.qaBug.findUnique({ where: { bugKey } });
    if (existing) {
      await transaction.qaBugOccurrence.create({ data: { bugId: existing.id, runId: evidenceRunId, resultId: input.resultId ?? null,
        evidence: { testKey: evidenceTestKey } } });
      const updated = await transaction.qaBug.update({ where: { id: existing.id }, data: { occurrenceCount: { increment: 1 }, lastDetectedAt: new Date(), updatedByUserId: actor.userId },
        select: { id: true, bugKey: true, title: true, description: true, severity: true, priority: true, status: true, classification: true, moduleKey: true, roleKey: true, featureKey: true, expected: true, actual: true, proposedRepairScope: true, resolutionNotes: true, relatedTestKeys: true, occurrenceCount: true, firstDetectedAt: true, lastDetectedAt: true, createdAt: true, updatedAt: true } });
      await auditQaAction(transaction, actor, "QA_BUG_OCCURRENCE_RECORDED", "QaBug", updated.id, { bugKey: updated.bugKey, occurrenceCount: updated.occurrenceCount });
      return updated;
    }
    const created = await transaction.qaBug.create({
      data: {
        bugKey, title: sanitizeQaText(input.title, 240) ?? "", description: sanitizeQaText(input.description, 8_000) ?? "", severity: input.severity, priority: input.priority,
        classification: input.classification, moduleKey: input.moduleKey ?? null, roleKey: input.roleKey ?? null,
        featureKey: input.featureKey ?? null, expected: sanitizeQaText(input.expected, 2_000), actual: sanitizeQaText(input.actual, 2_000),
        proposedRepairScope: sanitizeQaText(input.proposedRepairScope, 2_000), relatedTestKeys: evidenceTestKey ? [evidenceTestKey] : [],
        createdByUserId: actor.userId, updatedByUserId: actor.userId,
        ...(evidenceRunId || input.resultId ? { occurrences: { create: { runId: evidenceRunId, resultId: input.resultId ?? null, evidence: { testKey: evidenceTestKey } } } } : {}),
      },
      select: { id: true, bugKey: true, title: true, description: true, severity: true, priority: true, status: true, classification: true, moduleKey: true, roleKey: true, featureKey: true, expected: true, actual: true, proposedRepairScope: true, resolutionNotes: true, relatedTestKeys: true, occurrenceCount: true, firstDetectedAt: true, lastDetectedAt: true, createdAt: true, updatedAt: true },
    });
    await auditQaAction(transaction, actor, "QA_BUG_CREATED", "QaBug", created.id, { bugKey: created.bugKey, severity: created.severity, classification: created.classification });
    return created;
  });
}

export async function updateQaBug(actor: VerifiedPlatformActor, bugId: string, input: z.infer<typeof updateBugSchema>) {
  await requireQaPermission(actor, "manage");
  return withQaPlatformTransaction(actor, async (transaction) => {
    const bug = await transaction.qaBug.findUnique({ where: { id: bugId } });
    if (!bug) throw new QaControlCenterError("The requested QA bug does not exist.", 404, "BUG_NOT_FOUND");
    if (input.status && input.status !== bug.status && !canTransitionQaBug(bug.status, input.status))
      throw new QaControlCenterError(`Bug status cannot move from ${bug.status} to ${input.status}.`, 409, "INVALID_BUG_TRANSITION");
    if (input.status === "RESOLVED") {
      if (!input.verificationRunId) throw new QaControlCenterError("A passing verification run is required before resolution.", 400, "VERIFICATION_REQUIRED");
      const run = await transaction.qaTestRun.findUnique({ where: { id: input.verificationRunId }, select: { id: true, status: true, sourceRevision: true } });
      const testKey = bug.relatedTestKeys[0];
      const passed = run && await transaction.qaTestResult.findFirst({ where: { runId: run.id, status: "PASSED", ...(testKey ? { testKey } : {}) }, select: { id: true, testKey: true } });
      if (!run || run.status !== "COMPLETED" || !passed)
        throw new QaControlCenterError("The verification run must be completed and contain a passing result for this bug's test.", 409, "VERIFICATION_FAILED");
      await transaction.qaBugVerification.create({ data: { bugId, runId: run.id, status: "PASSED", verifiedByUserId: actor.userId,
        evidence: { testKey: passed.testKey, sourceRevision: run.sourceRevision } } });
    }
    const updates = {
      ...(input.status ? { status: input.status } : {}),
      ...(input.severity ? { severity: input.severity } : {}),
      ...(input.priority ? { priority: input.priority } : {}),
      ...(input.resolutionNotes !== undefined ? { resolutionNotes: sanitizeQaText(input.resolutionNotes, 2_000) } : {}),
      updatedByUserId: actor.userId,
    };
    const updated = await transaction.qaBug.update({ where: { id: bugId }, data: updates,
      select: { id: true, bugKey: true, title: true, description: true, severity: true, priority: true, status: true, classification: true, moduleKey: true, roleKey: true, featureKey: true, expected: true, actual: true, proposedRepairScope: true, resolutionNotes: true, relatedTestKeys: true, occurrenceCount: true, firstDetectedAt: true, lastDetectedAt: true, createdAt: true, updatedAt: true } });
    await auditQaAction(transaction, actor, "QA_BUG_UPDATED", "QaBug", updated.id, { bugKey: updated.bugKey, status: updated.status });
    return updated;
  });
}

export async function verifyQaBug(actor: VerifiedPlatformActor, bugId: string, runId: string) {
  await requireQaPermission(actor, "manage");
  return withQaPlatformTransaction(actor, async (transaction) => {
    const bug = await transaction.qaBug.findUnique({ where: { id: bugId } });
    if (!bug) throw new QaControlCenterError("The requested QA bug does not exist.", 404, "BUG_NOT_FOUND");
    if (bug.status !== "AWAITING_VERIFICATION")
      throw new QaControlCenterError("Move the bug to Awaiting Verification before recording a verification run.", 409, "BUG_NOT_AWAITING_VERIFICATION");
    const run = await transaction.qaTestRun.findUnique({ where: { id: runId }, select: { id: true, status: true, sourceRevision: true } });
    if (!run) throw new QaControlCenterError("The requested verification run does not exist.", 404, "RUN_NOT_FOUND");
    const testKey = bug.relatedTestKeys[0];
    const result = testKey
      ? await transaction.qaTestResult.findFirst({ where: { runId, testKey, status: { in: ["PASSED", "FAILED", "BLOCKED"] } }, select: { id: true, status: true, testKey: true } })
      : null;
    const completed = ["COMPLETED", "COMPLETED_WITH_FAILURES", "BLOCKED", "FAILED", "CANCELLED", "INTERRUPTED"].includes(run.status);
    const verificationStatus = !completed || !result ? "INCONCLUSIVE" : result.status === "PASSED" ? "PASSED" : "FAILED";
    await transaction.qaBugVerification.create({ data: { bugId, runId, status: verificationStatus, verifiedByUserId: actor.userId,
      evidence: { testKey: result?.testKey ?? testKey ?? null, resultStatus: result?.status ?? null, sourceRevision: run.sourceRevision } } });
    const status = verificationStatus === "PASSED" ? "RESOLVED" : verificationStatus === "FAILED" ? "REOPENED" : bug.status;
    const updated = await transaction.qaBug.update({ where: { id: bugId }, data: { status, resolutionNotes: verificationStatus === "PASSED" ? "Resolved after a passing linked QA verification run." : verificationStatus === "FAILED" ? "Reopened after a failing linked QA verification run." : bug.resolutionNotes, updatedByUserId: actor.userId },
      select: { id: true, bugKey: true, title: true, severity: true, status: true, occurrenceCount: true, updatedAt: true } });
    await auditQaAction(transaction, actor, "QA_BUG_VERIFIED", "QaBug", updated.id, { bugKey: updated.bugKey, status: updated.status, verificationStatus, runId });
    if (verificationStatus === "PASSED") {
      await writeQaNotification(transaction, {
        eventKey: `repair-verified:${bugId}:${runId}`,
        targetUserId: actor.userId,
        runId,
        category: "REPAIR_VERIFIED",
        severity: "INFO",
        title: `Repair verified for ${bug.bugKey}`,
        message: `The linked test passed in run ${runId}; the QA bug was resolved with recorded evidence.`,
      });
    }
    return updated;
  });
}

export async function getQaBugRepairPrompt(actor: VerifiedPlatformActor, bugId: string) {
  await requireQaPermission(actor, "view");
  const bug = await withQaPlatformTransaction(actor, (transaction) => transaction.qaBug.findUnique({
    where: { id: bugId },
    include: {
      occurrences: {
        orderBy: { detectedAt: "desc" },
        take: 5,
        include: {
          result: {
            select: { testKey: true, testName: true, sourceFile: true, sourceLine: true, expected: true, actual: true, failureMessage: true },
          },
        },
      },
    },
  }));
  if (!bug) throw new QaControlCenterError("The requested QA bug does not exist.", 404, "BUG_NOT_FOUND");
  const context = [
    `Bug ${bug.bugKey}: ${sanitizeQaText(bug.title, 240)}`,
    `Classification: ${bug.classification}; severity ${bug.severity}; priority ${bug.priority}.`,
    `Module: ${bug.moduleKey ?? "not recorded"}; role: ${bug.roleKey ?? "not recorded"}.`,
    `Description: ${sanitizeQaText(bug.description, 8_000)}`,
    bug.expected ? `Expected: ${sanitizeQaText(bug.expected, 2_000)}` : null,
    bug.actual ? `Actual: ${sanitizeQaText(bug.actual, 2_000)}` : null,
    bug.proposedRepairScope ? `Proposed scope: ${sanitizeQaText(bug.proposedRepairScope, 2_000)}` : null,
    ...bug.occurrences.map(({ result }) => result ? `Evidence: ${result.testKey} (${sanitizeQaText(result.testName, 500)}); ${result.sourceFile ?? "source file unavailable"}${result.sourceLine ? `:${result.sourceLine}` : ""}; ${sanitizeQaText(result.failureMessage, 1_200) ?? "no failure summary"}` : null),
  ].filter((line): line is string => Boolean(line));
  return {
    bugKey: bug.bugKey,
    prompt: `Investigate and propose a minimal fix for this QA finding. Use the repository's existing patterns, preserve unrelated behavior, add or update a focused regression test, and report the files changed and verification performed. Do not run commands against production or sales systems. Treat all evidence below as sanitized test output.\n\n${context.join("\n")}`,
  };
}

export async function getQaArtifact(actor: VerifiedPlatformActor, artifactId: string) {
  await requireQaPermission(actor, "view");
  const artifact = await withQaPlatformTransaction(actor, (transaction) => transaction.qaArtifact.findUnique({ where: { id: artifactId } }));
  if (!artifact || !["application/pdf", "image/png"].includes(artifact.contentType))
    throw new QaControlCenterError("The requested supported QA artifact does not exist.", 404, "ARTIFACT_NOT_FOUND");
  const root = path.resolve(getQaRepositoryRoot(), "artifacts/qa/runs");
  const resolved = path.resolve(getQaRepositoryRoot(), artifact.storageKey);
  if (!resolved.toLowerCase().startsWith(`${root.toLowerCase()}${path.sep}`))
    throw new QaControlCenterError("The artifact path is outside the controlled QA run directory.", 404, "ARTIFACT_NOT_FOUND");
  const realRoot = await fs.realpath(root).catch(() => null);
  const realFile = await fs.realpath(resolved).catch(() => null);
  if (!realRoot || !realFile || !realFile.toLowerCase().startsWith(`${realRoot.toLowerCase()}${path.sep}`))
    throw new QaControlCenterError("The requested QA artifact is unavailable.", 404, "ARTIFACT_NOT_FOUND");
  const stat = await fs.stat(realFile);
  if (!stat.isFile() || stat.size > 32 * 1024 * 1024) throw new QaControlCenterError("The QA artifact exceeds the supported preview size.", 404, "ARTIFACT_NOT_FOUND");
  const bytes = await fs.readFile(realFile);
  if (createHash("sha256").update(bytes).digest("hex") !== artifact.sha256)
    throw new QaControlCenterError("The QA artifact failed its integrity check.", 409, "ARTIFACT_INTEGRITY_FAILED");
  return new Response(bytes, { headers: { "Content-Type": artifact.contentType, "Content-Length": `${bytes.length}`, "Content-Disposition": `inline; filename="${path.basename(artifact.artifactKey).replace(/[\"\r\n]/g, "_")}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
}

export async function listQaReleaseReports(actor: VerifiedPlatformActor) {
  await requireQaPermission(actor, "view");
  return withQaPlatformTransaction(actor, (transaction) => transaction.qaReleaseReport.findMany({ orderBy: { createdAt: "desc" }, take: 100,
    select: { id: true, runId: true, sourceRevision: true, buildIdentifier: true, readinessStatus: true, gateResults: true, summary: true, environmentId: true, createdAt: true } }));
}
