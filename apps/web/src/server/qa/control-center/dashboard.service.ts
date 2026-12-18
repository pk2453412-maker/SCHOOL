import "server-only";
import type { VerifiedPlatformActor } from "@arclivo/permissions/server";
import { requireQaPermission, QaControlCenterError, withQaPlatformTransaction } from "./qa-access";
import { getQaRegistryInventory } from "./inventory";
import { getQaEnvironmentStatus } from "./qa-environment";
import { evaluateQaReleaseReadiness, summarizeQaRuns, type QaReleaseGate } from "./metrics";
import { QA_MANUAL_VERIFICATION_ITEMS } from "./manual-verification.service";
import { writeQaNotification } from "./notifications";

const reportWindowDays = 30;
const terminalStatuses = ["COMPLETED", "COMPLETED_WITH_FAILURES", "CANCELLED", "BLOCKED", "INTERRUPTED", "FAILED"];

function currentBuildRevision(): string | null {
  const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GIT_COMMIT_SHA ?? null;
  return revision && /^[a-f0-9]{7,40}$/i.test(revision) ? revision : null;
}

function sumByKey(rows: Array<{ status: string; _count: { _all: number } }>) {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.status, row._count._all);
  return counts;
}

function aggregateHealthRows(
  rows: Array<{ key: string | null; status: string; _count: { _all: number } }>,
) {
  const values = new Map<string, { total: number; passed: number; failed: number; skipped: number; blocked: number }>();
  for (const row of rows) {
    if (!row.key) continue;
    const value = values.get(row.key) ?? { total: 0, passed: 0, failed: 0, skipped: 0, blocked: 0 };
    value.total += row._count._all;
    if (row.status === "PASSED") value.passed += row._count._all;
    if (row.status === "FAILED") value.failed += row._count._all;
    if (row.status === "SKIPPED") value.skipped += row._count._all;
    if (row.status === "BLOCKED") value.blocked += row._count._all;
    values.set(row.key, value);
  }
  return values;
}

function healthStatus(counts?: { total: number; passed: number; failed: number; skipped: number; blocked: number }) {
  if (!counts || counts.total === 0) return "UNTESTED" as const;
  if (counts.failed > 0 || counts.blocked > 0) return "FAILED" as const;
  if (counts.skipped > 0) return "PARTIAL" as const;
  return "PASSED" as const;
}

export async function getQaDashboard(actor: VerifiedPlatformActor) {
  await requireQaPermission(actor, "view");
  const inventory = getQaRegistryInventory();
  const environment = await getQaEnvironmentStatus();
  const since = new Date(Date.now() - reportWindowDays * 24 * 60 * 60 * 1000);
  const currentRevision = currentBuildRevision();

  return withQaPlatformTransaction(actor, async (transaction) => {
    const [runAggregate, resultRows, typeRows, roleRows, moduleRows, routeRows, browserRows, deviceRows, recentRuns, activeRun, latestRun, currentBuildRun, currentBuildTypeRows, currentBuildRoleRows, currentBuildModuleRows, currentBuildFeatureRows, currentBuildVisualFailures, currentBuildAccessibilityFailures, currentBuildDocumentArtifacts, openBugs, bugSeverities, latestCodeCoverage, recentFailures, artifactGroups, manualRows] = await Promise.all([
      transaction.qaTestRun.aggregate({
        where: { createdAt: { gte: since } },
        _count: { _all: true },
        _sum: {
          completedTests: true,
          passedTests: true,
          failedTests: true,
          skippedTests: true,
          blockedTests: true,
          flakyTests: true,
          pendingTests: true,
        },
        _avg: { durationMs: true },
      }),
      transaction.qaTestResult.groupBy({ by: ["status"], where: { createdAt: { gte: since } }, _count: { _all: true } }),
      transaction.qaTestResult.groupBy({ by: ["testType", "status"], where: { createdAt: { gte: since } }, _count: { _all: true } }),
      transaction.qaTestResult.groupBy({ by: ["roleKey", "status"], where: { createdAt: { gte: since }, roleKey: { not: null } }, _count: { _all: true } }),
      transaction.qaTestResult.groupBy({ by: ["moduleKey", "status"], where: { createdAt: { gte: since }, moduleKey: { not: null } }, _count: { _all: true } }),
      transaction.qaTestResult.groupBy({ by: ["route", "status"], where: { createdAt: { gte: since }, route: { not: null } }, _count: { _all: true } }),
      transaction.qaTestResult.groupBy({ by: ["browser"], where: { createdAt: { gte: since }, browser: { not: null } }, _count: { _all: true } }),
      transaction.qaTestResult.groupBy({ by: ["deviceProfile"], where: { createdAt: { gte: since }, deviceProfile: { not: null } }, _count: { _all: true } }),
      transaction.qaTestRun.findMany({ orderBy: { createdAt: "desc" }, take: 12 }),
      transaction.qaTestRun.findFirst({ where: { status: { in: ["QUEUED", "PREPARING", "VALIDATING", "EXECUTING", "COLLECTING", "GENERATING", "CANCEL_REQUESTED"] } }, orderBy: { createdAt: "asc" } }),
      transaction.qaTestRun.findFirst({ orderBy: { createdAt: "desc" } }),
      currentRevision
        ? transaction.qaTestRun.findFirst({ where: { sourceRevision: currentRevision }, orderBy: { createdAt: "desc" } })
        : Promise.resolve(null),
      transaction.qaTestResult.groupBy({ by: ["testType", "status"], where: { run: { is: { sourceRevision: currentRevision ?? "" } } }, _count: { _all: true } }),
      transaction.qaTestResult.groupBy({ by: ["roleKey", "status"], where: { run: { is: { sourceRevision: currentRevision ?? "" } }, roleKey: { not: null } }, _count: { _all: true } }),
      transaction.qaTestResult.groupBy({ by: ["moduleKey", "status"], where: { run: { is: { sourceRevision: currentRevision ?? "" } }, moduleKey: { not: null } }, _count: { _all: true } }),
      transaction.qaTestResult.groupBy({ by: ["featureKey", "status"], where: { run: { is: { sourceRevision: currentRevision ?? "" } }, featureKey: { not: null } }, _count: { _all: true } }),
      transaction.qaTestResult.count({ where: { run: { is: { sourceRevision: currentRevision ?? "" } }, testType: { in: ["VISUAL", "VISUAL_FOUNDATION"] }, status: "FAILED" } }),
      transaction.qaTestResult.count({ where: { run: { is: { sourceRevision: currentRevision ?? "" } }, testType: { in: ["ACCESSIBILITY", "ACCESSIBILITY_SOURCE"] }, status: "FAILED" } }),
      transaction.qaArtifact.count({ where: { run: { is: { sourceRevision: currentRevision ?? "" } }, artifactType: { startsWith: "DOCUMENT_" } } }),
      transaction.qaBug.count({ where: { status: { notIn: ["RESOLVED", "DEFERRED"] } } }),
      transaction.qaBug.groupBy({ by: ["severity"], where: { status: { notIn: ["RESOLVED", "DEFERRED"] } }, _count: { _all: true } }),
      transaction.qaCoverageSnapshot.findFirst({ where: { category: "CODE" }, orderBy: { createdAt: "desc" } }),
      transaction.qaTestResult.findMany({ where: { status: "FAILED", createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, take: 8, select: { id: true, testKey: true, testName: true, testType: true, roleKey: true, moduleKey: true, route: true, failureMessage: true, createdAt: true, run: { select: { id: true, runKey: true, sourceRevision: true, profileName: true } } } }),
      transaction.qaArtifact.groupBy({ by: ["artifactType"], where: { createdAt: { gte: since } }, _count: { _all: true }, _sum: { sizeBytes: true } }),
      transaction.qaControlConfig.findMany({ where: { key: { startsWith: `qa.manual:${(currentRevision ?? "unknown").slice(0, 40)}:` } }, select: { key: true, value: true } }),
    ]);

    const sums = runAggregate._sum;
    const resultCounts = sumByKey(resultRows);
    const roleCounts = aggregateHealthRows(roleRows.map((row) => ({ key: row.roleKey, status: row.status, _count: row._count })));
    const moduleCounts = aggregateHealthRows(moduleRows.map((row) => ({ key: row.moduleKey, status: row.status, _count: row._count })));
    const currentRoleCounts = aggregateHealthRows(currentBuildRoleRows.map((row) => ({ key: row.roleKey, status: row.status, _count: row._count })));
    const currentModuleCounts = aggregateHealthRows(currentBuildModuleRows.map((row) => ({ key: row.moduleKey, status: row.status, _count: row._count })));
    const currentFeatureCounts = aggregateHealthRows(currentBuildFeatureRows.map((row) => ({ key: row.featureKey, status: row.status, _count: row._count })));
    const routeCounts = aggregateHealthRows(routeRows.map((row) => ({ key: row.route, status: row.status, _count: row._count })));
    const testTypes = aggregateHealthRows(typeRows.map((row) => ({ key: row.testType, status: row.status, _count: row._count })));
    const roleHealth = inventory.roles.map((role) => ({
      ...role,
      ...(roleCounts.get(role.key) ?? { total: 0, passed: 0, failed: 0, skipped: 0, blocked: 0 }),
      health: healthStatus(roleCounts.get(role.key)),
    }));
    const moduleHealth = inventory.modules.map((module) => ({
      ...module,
      ...(moduleCounts.get(module.key) ?? { total: 0, passed: 0, failed: 0, skipped: 0, blocked: 0 }),
      health: healthStatus(moduleCounts.get(module.key)),
    }));
    const routeHealth = inventory.routes.map((route) => ({
      ...route,
      ...(routeCounts.get(route.route) ?? { total: 0, passed: 0, failed: 0, skipped: 0, blocked: 0 }),
      health: healthStatus(routeCounts.get(route.route)),
    }));
    const resultTotals = {
      passedTests: sums.passedTests ?? 0,
      failedTests: sums.failedTests ?? 0,
      skippedTests: sums.skippedTests ?? 0,
      blockedTests: sums.blockedTests ?? 0,
      flakyTests: sums.flakyTests ?? 0,
      pendingTests: sums.pendingTests ?? 0,
      completedTests: sums.completedTests ?? 0,
      expectedTests: null,
    };
    const metrics = summarizeQaRuns([resultTotals], 0);
    const currentBuildTestTypes = aggregateHealthRows(currentBuildTypeRows.map((row) => ({ key: row.testType, status: row.status, _count: row._count })));
    const trend = [...recentRuns].reverse().map((run) => ({
      runId: run.id,
      runKey: run.runKey,
      profileName: run.profileName,
      createdAt: run.createdAt,
      passed: run.passedTests,
      failed: run.failedTests,
      skipped: run.skippedTests,
      blocked: run.blockedTests,
      status: run.status,
    }));
    const severityCounts = new Map(bugSeverities.map((item) => [item.severity, item._count._all]));
    const visualFailures = await transaction.qaTestResult.count({
      where: { testType: { in: ["VISUAL", "VISUAL_FOUNDATION"] }, status: "FAILED", createdAt: { gte: since } },
    });
    const accessibilityIssues = await transaction.qaTestResult.count({
      where: { testType: { in: ["ACCESSIBILITY", "ACCESSIBILITY_SOURCE"] }, status: "FAILED", createdAt: { gte: since } },
    });
    const documentArtifacts = artifactGroups
      .filter((item) => item.artifactType.startsWith("DOCUMENT_"))
      .reduce((total, item) => total + item._count._all, 0);
    const criticalOpenBugs = (severityCounts.get("P0") ?? 0) + (severityCounts.get("P1") ?? 0);
    const manualVerifiedKeys = new Set(manualRows.flatMap((row) => {
      const value = row.value && typeof row.value === "object" && !Array.isArray(row.value) ? row.value as Record<string, unknown> : {};
      return value.status === "VERIFIED" && typeof value.evidence === "string" && value.evidence.trim().length >= 20
        && typeof value.reviewedByUserId === "string" && typeof value.reviewedAt === "string"
        ? [row.key.slice(`qa.manual:${(currentRevision ?? "unknown").slice(0, 40)}:`.length)] : [];
    }));
    const verifiedManualCount = QA_MANUAL_VERIFICATION_ITEMS.filter((item) => manualVerifiedKeys.has(item.key)).length;
    const implementedModules = inventory.modules.filter((module) => ["AVAILABLE", "PARTIAL"].includes(module.status));
    const roleEvidenceCount = inventory.roles.filter((role) => (currentRoleCounts.get(role.key)?.total ?? 0) > 0).length;
    const moduleEvidenceCount = implementedModules.filter((module) => (currentModuleCounts.get(module.key)?.total ?? 0) > 0).length;
    const featureEvidenceCount = inventory.features.filter((feature) => (currentFeatureCounts.get(feature.key)?.total ?? 0) > 0).length;
    const featureCoveragePassed = inventory.features.length > 0 && featureEvidenceCount === inventory.features.length
      && inventory.features.every((feature) => {
        const counts = currentFeatureCounts.get(feature.key);
        return Boolean(counts && counts.passed > 0 && counts.failed === 0 && counts.skipped === 0 && counts.blocked === 0);
      });
    const functionalRunMatchesBuild = Boolean(
      currentBuildRun && currentBuildRun.status === "COMPLETED",
    );
    const releaseGates: QaReleaseGate[] = [
      {
        key: "environment",
        required: true,
        verified: environment.status === "VERIFIED",
        passed: environment.status === "VERIFIED",
        blocked: environment.status === "BLOCKED",
        summary: environment.status === "VERIFIED"
          ? "The dedicated QA database, Redis, application, storage, and current isolation attestation passed."
          : "A fresh dedicated QA environment verification is required before release evidence can be collected.",
      },
      {
        key: "functional",
        required: true,
        verified: Boolean(currentBuildRun && terminalStatuses.includes(currentBuildRun.status)),
        passed: functionalRunMatchesBuild,
        summary: latestRun
          ? "A QA run for the current build must pass before readiness can be verified."
          : "No completed run is recorded for this build.",
      },
      {
        key: "roles",
        required: true,
        verified: roleEvidenceCount === inventory.roles.length,
        passed: roleEvidenceCount === inventory.roles.length && [...currentRoleCounts.values()].every((counts) => counts.failed === 0 && counts.skipped === 0 && counts.blocked === 0 && counts.passed > 0),
        summary: `${roleEvidenceCount} of ${inventory.roles.length} discovered roles have current-build test evidence.`,
      },
      {
        key: "modules",
        required: true,
        verified: moduleEvidenceCount === implementedModules.length,
        passed: moduleEvidenceCount === implementedModules.length && [...currentModuleCounts.values()].every((counts) => counts.failed === 0 && counts.skipped === 0 && counts.blocked === 0 && counts.passed > 0),
        summary: `${moduleEvidenceCount} of ${implementedModules.length} implemented ERP modules have current-build test evidence.`,
      },
      {
        key: "feature-coverage",
        required: true,
        verified: featureEvidenceCount === inventory.features.length && inventory.features.length > 0,
        passed: featureCoveragePassed,
        summary: `${featureEvidenceCount} of ${inventory.features.length} discovered feature keys have current-build passing test evidence; ${inventory.summary.unlinkedRoutes} discovered routes still lack a feature mapping.`,
      },
      {
        key: "route-inventory",
        required: true,
        verified: inventory.summary.unlinkedRoutes === 0,
        passed: inventory.summary.unlinkedRoutes === 0,
        summary: `${inventory.summary.linkedRoutes} of ${inventory.summary.routes} discovered page routes are linked to the feature registry.`,
      },
      {
        key: "visual",
        required: true,
        verified: (currentBuildTestTypes.get("VISUAL")?.total ?? 0) + (currentBuildTestTypes.get("VISUAL_FOUNDATION")?.total ?? 0) > 0,
        passed: currentBuildVisualFailures === 0 && (currentBuildTestTypes.get("VISUAL")?.failed ?? 0) === 0 && (currentBuildTestTypes.get("VISUAL_FOUNDATION")?.failed ?? 0) === 0 && (currentBuildTestTypes.get("VISUAL")?.total ?? 0) + (currentBuildTestTypes.get("VISUAL_FOUNDATION")?.total ?? 0) > 0,
        summary: "Screenshot comparisons with reviewed baselines must pass.",
      },
      {
        key: "documents",
        required: true,
        verified: (currentBuildTestTypes.get("DOCUMENT")?.total ?? 0) > 0 && currentBuildDocumentArtifacts > 0,
        passed: (currentBuildTestTypes.get("DOCUMENT")?.failed ?? 0) === 0 && (currentBuildTestTypes.get("DOCUMENT")?.blocked ?? 0) === 0 && (currentBuildTestTypes.get("DOCUMENT")?.total ?? 0) > 0 && currentBuildDocumentArtifacts > 0,
        summary: currentBuildDocumentArtifacts > 0
          ? "Generated document structure passed; QR and physical-print verification remain separate gates."
          : "No generated document artifacts are recorded for this build.",
      },
      {
        key: "accessibility",
        required: true,
        verified: (currentBuildTestTypes.get("ACCESSIBILITY")?.total ?? 0) + (currentBuildTestTypes.get("ACCESSIBILITY_SOURCE")?.total ?? 0) > 0,
        passed: currentBuildAccessibilityFailures === 0 && (currentBuildTestTypes.get("ACCESSIBILITY")?.failed ?? 0) === 0 && (currentBuildTestTypes.get("ACCESSIBILITY_SOURCE")?.failed ?? 0) === 0 && (currentBuildTestTypes.get("ACCESSIBILITY")?.total ?? 0) + (currentBuildTestTypes.get("ACCESSIBILITY_SOURCE")?.total ?? 0) > 0,
        summary: "A browser accessibility scan must be recorded; source tests do not establish page-level accessibility.",
      },
      { key: "build", required: true, verified: false, passed: false, summary: "Production build status is not connected to the QA run registry." },
      { key: "typecheck", required: true, verified: false, passed: false, summary: "Type-check status is not connected to the QA run registry." },
      { key: "lint", required: true, verified: false, passed: false, summary: "Lint status is not connected to the QA run registry." },
      { key: "migration", required: true, verified: false, passed: false, summary: "Isolated migration verification is not connected to the QA run registry." },
      { key: "devices", required: true, verified: false, passed: false, summary: "Required physical device verification remains manual." },
      { key: "manual-verification", required: true, verified: verifiedManualCount === QA_MANUAL_VERIFICATION_ITEMS.length, passed: verifiedManualCount === QA_MANUAL_VERIFICATION_ITEMS.length, summary: `${verifiedManualCount} of ${QA_MANUAL_VERIFICATION_ITEMS.length} manual checks have evidence recorded for the current build.` },
      { key: "critical-bugs", required: true, verified: true, passed: criticalOpenBugs === 0, summary: `${criticalOpenBugs} open P0/P1 bug(s).` },
    ];
    const readiness = evaluateQaReleaseReadiness(releaseGates);
    const roleCoverage = {
      covered: roleHealth.filter((role) => role.health !== "UNTESTED").length,
      total: roleHealth.length,
      ratio: roleHealth.length > 0 ? roleHealth.filter((role) => role.health !== "UNTESTED").length / roleHealth.length : null,
    };
    const moduleCoverage = {
      covered: moduleHealth.filter((module) => module.health !== "UNTESTED").length,
      total: moduleHealth.length,
      ratio: moduleHealth.length > 0 ? moduleHealth.filter((module) => module.health !== "UNTESTED").length / moduleHealth.length : null,
    };
    const routeCoverage = {
      covered: routeHealth.filter((route) => route.health !== "UNTESTED").length,
      total: routeHealth.length,
      ratio: routeHealth.length > 0 ? routeHealth.filter((route) => route.health !== "UNTESTED").length / routeHealth.length : null,
    };
    return {
      generatedAt: new Date().toISOString(),
      reportWindowDays,
      dataState: runAggregate._count._all > 0 ? "RECORDED" : "EMPTY",
      currentBuildRevision: currentRevision,
      environment,
      inventory: inventory.summary,
      metrics: {
        totalDiscoveredTests: null,
        totalExecutedTests: (resultCounts.get("PASSED") ?? 0) + (resultCounts.get("FAILED") ?? 0),
        passedTests: resultTotals.passedTests,
        failedTests: resultTotals.failedTests,
        skippedTests: resultTotals.skippedTests,
        blockedTests: resultTotals.blockedTests,
        flakyTests: resultTotals.flakyTests,
        pendingTests: activeRun ? activeRun.pendingTests : 0,
        passRate: metrics.passRate,
        averageRunDurationMs: runAggregate._avg.durationMs ?? null,
        runCount: runAggregate._count._all,
      },
      coverage: {
        code: latestCodeCoverage
          ? { total: latestCodeCoverage.totalCount, covered: latestCodeCoverage.coveredCount, ratio: latestCodeCoverage.coverageRatio, sourceRevision: latestCodeCoverage.sourceRevision, createdAt: latestCodeCoverage.createdAt }
          : { total: null, covered: null, ratio: null, state: "NOT_RECORDED" },
        roles: roleCoverage,
        modules: moduleCoverage,
        features: {
          covered: featureEvidenceCount,
          total: inventory.features.length,
          ratio: inventory.features.length ? featureEvidenceCount / inventory.features.length : null,
          unlinkedRoutes: inventory.summary.unlinkedRoutes,
          state: featureEvidenceCount === inventory.features.length && inventory.features.length > 0 ? "RECORDED" : "COVERAGE_GAP",
        },
        routes: routeCoverage,
        browsers: { recordedProfiles: browserRows.length, profiles: browserRows.map((row) => row.browser).filter(Boolean), state: browserRows.length ? "RECORDED" : "NOT_RECORDED" },
        responsive: { recordedProfiles: deviceRows.length, profiles: deviceRows.map((row) => row.deviceProfile).filter(Boolean), requiredViewports: inventory.summary.viewportWidths, state: deviceRows.length ? "RECORDED" : "NOT_RECORDED" },
        websiteTemplates: { covered: 0, total: inventory.summary.websiteTemplates, ratio: inventory.summary.websiteTemplates ? 0 : null, state: "NOT_RECORDED" },
        documents: { generatedArtifacts: documentArtifacts, testResults: testTypes.get("DOCUMENT")?.total ?? 0, failedResults: testTypes.get("DOCUMENT")?.failed ?? 0, state: documentArtifacts > 0 ? "RECORDED" : "NOT_RECORDED" },
        accessibility: { failedRules: accessibilityIssues, testResults: (testTypes.get("ACCESSIBILITY")?.total ?? 0) + (testTypes.get("ACCESSIBILITY_SOURCE")?.total ?? 0), state: testTypes.has("ACCESSIBILITY") || testTypes.has("ACCESSIBILITY_SOURCE") ? "RECORDED" : "NOT_RECORDED" },
      },
      issueSummary: {
        openBugs,
        bySeverity: Object.fromEntries(["P0", "P1", "P2", "P3", "P4"].map((severity) => [severity, severityCounts.get(severity) ?? 0])),
        visualRegressions: visualFailures,
        accessibilityIssues,
      },
      activeRun: activeRun ? {
        id: activeRun.id, runKey: activeRun.runKey, profileId: activeRun.profileId, profileName: activeRun.profileName,
        status: activeRun.status, stage: activeRun.stage, expectedTests: activeRun.expectedTests,
        completedTests: activeRun.completedTests, passedTests: activeRun.passedTests, failedTests: activeRun.failedTests,
        skippedTests: activeRun.skippedTests, blockedTests: activeRun.blockedTests, pendingTests: activeRun.pendingTests,
        currentSuite: activeRun.currentSuite, currentTest: activeRun.currentTest, currentModule: activeRun.currentModule,
        currentRole: activeRun.currentRole, startedAt: activeRun.startedAt, createdAt: activeRun.createdAt,
        workerHeartbeatAt: activeRun.workerHeartbeatAt, lastEventSequence: activeRun.lastEventSequence,
      } : null,
      latestRun: latestRun ? {
        id: latestRun.id, runKey: latestRun.runKey, profileId: latestRun.profileId, profileName: latestRun.profileName,
        status: latestRun.status, stage: latestRun.stage, sourceRevision: latestRun.sourceRevision,
        startedAt: latestRun.startedAt, finishedAt: latestRun.finishedAt, createdAt: latestRun.createdAt,
      } : null,
      currentBuildRunId: currentBuildRun?.id ?? null,
      recentRuns: trend,
      recentFailures,
      roleHealth,
      moduleHealth,
      releaseReadiness: readiness,
    };
  });
}

export async function getQaCoverage(actor: VerifiedPlatformActor) {
  await requireQaPermission(actor, "view");
  const inventory = getQaRegistryInventory();
  return withQaPlatformTransaction(actor, async (transaction) => {
    const [roleRows, moduleRows, routeRows, featureRows] = await Promise.all([
      transaction.qaTestResult.groupBy({ by: ["roleKey", "status"], where: { roleKey: { not: null } }, _count: { _all: true } }),
      transaction.qaTestResult.groupBy({ by: ["moduleKey", "status"], where: { moduleKey: { not: null } }, _count: { _all: true } }),
      transaction.qaTestResult.groupBy({ by: ["route", "status"], where: { route: { not: null } }, _count: { _all: true } }),
      transaction.qaTestResult.groupBy({ by: ["featureKey", "status"], where: { featureKey: { not: null } }, _count: { _all: true } }),
    ]);
    const roles = aggregateHealthRows(roleRows.map((row) => ({ key: row.roleKey, status: row.status, _count: row._count })));
    const modules = aggregateHealthRows(moduleRows.map((row) => ({ key: row.moduleKey, status: row.status, _count: row._count })));
    const routes = aggregateHealthRows(routeRows.map((row) => ({ key: row.route, status: row.status, _count: row._count })));
    const features = aggregateHealthRows(featureRows.map((row) => ({ key: row.featureKey, status: row.status, _count: row._count })));
    return {
      inventory: inventory.summary,
      roles: inventory.roles.map((role) => ({ ...role, counts: roles.get(role.key) ?? null, state: healthStatus(roles.get(role.key)) })),
      modules: inventory.modules.map((module) => ({ ...module, counts: modules.get(module.key) ?? null, state: healthStatus(modules.get(module.key)) })),
      routes: inventory.routes.map((route) => ({ ...route, counts: routes.get(route.route) ?? null, state: healthStatus(routes.get(route.route)) })),
      features: inventory.features.map((feature) => ({ ...feature, counts: features.get(feature.key) ?? null, state: healthStatus(features.get(feature.key)) })),
      codeCoverage: await transaction.qaCoverageSnapshot.findFirst({ where: { category: "CODE" }, orderBy: { createdAt: "desc" } }),
    };
  });
}

export async function getQaReleaseReadiness(actor: VerifiedPlatformActor) {
  const dashboard = await getQaDashboard(actor);
  return dashboard.releaseReadiness;
}

export async function createQaReleaseReport(actor: VerifiedPlatformActor) {
  await requireQaPermission(actor, "manage");
  const dashboard = await getQaDashboard(actor);
  return withQaPlatformTransaction(actor, async (transaction) => {
    const report = await transaction.qaReleaseReport.create({
      data: {
        runId: dashboard.currentBuildRunId,
        sourceRevision: dashboard.currentBuildRevision,
        buildIdentifier: dashboard.currentBuildRevision,
        readinessStatus: dashboard.releaseReadiness.status,
        gateResults: dashboard.releaseReadiness.gates.map((gate) => ({ key: gate.key, required: gate.required, verified: gate.verified, passed: gate.passed, blocked: gate.blocked ?? false, summary: gate.summary })),
        summary: dashboard.releaseReadiness.blockers.slice(0, 4).join(" ").slice(0, 2_000) || "All recorded release readiness gates passed; manual review is still required.",
        environmentId: "dedicated-local-qa",
        generatedByUserId: actor.userId,
      },
      select: { id: true, runId: true, sourceRevision: true, buildIdentifier: true, readinessStatus: true, gateResults: true, summary: true, environmentId: true, createdAt: true },
    });
    await transaction.auditLog.create({
      data: { actorId: actor.userId, action: "QA_RELEASE_REPORT_CREATED", entityType: "QaReleaseReport", entityId: report.id, metadata: { status: report.readinessStatus, sourceRevision: report.sourceRevision } },
    });
    if (report.readinessStatus !== "READY_FOR_REVIEW") {
      await writeQaNotification(transaction, {
        eventKey: `release-blocker:${report.id}`,
        targetUserId: actor.userId,
        category: "RELEASE_BLOCKER",
        severity: "ERROR",
        title: `Release gates are ${report.readinessStatus.replaceAll("_", " ")}`,
        message: dashboard.releaseReadiness.blockers.slice(0, 3).join(" ").slice(0, 900) || "Required release evidence is not complete for this build.",
      });
    }
    return report;
  });
}

export async function reviewQaReleaseReport(actor: VerifiedPlatformActor, reportId: string, input: { decision: "APPROVE" | "REJECT"; notes: string }) {
  await requireQaPermission(actor, "manage");
  const notes = input.notes.trim();
  if (notes.length < 10 || notes.length > 2_000)
    throw new QaControlCenterError("Release review notes must contain between 10 and 2,000 characters.", 400, "INVALID_REVIEW_NOTES");
  return withQaPlatformTransaction(actor, async (transaction) => {
    const report = await transaction.qaReleaseReport.findUnique({ where: { id: reportId } });
    if (!report) throw new QaControlCenterError("The requested release report does not exist.", 404, "RELEASE_REPORT_NOT_FOUND");
    if (input.decision === "APPROVE") {
      const revision = currentBuildRevision();
      if (!revision || report.sourceRevision !== revision || report.buildIdentifier !== revision)
        throw new QaControlCenterError("Release approval applies only to a report for the exact current tested build.", 409, "RELEASE_BUILD_MISMATCH");
      if (report.readinessStatus !== "READY_FOR_REVIEW")
        throw new QaControlCenterError("The release report must be READY_FOR_REVIEW before approval.", 409, "RELEASE_REPORT_NOT_READY");
      const gates = Array.isArray(report.gateResults) ? report.gateResults : [];
      const requiredGates = gates.filter((gate): gate is { required: boolean; verified: boolean; passed: boolean } =>
        typeof gate === "object" && gate !== null && "required" in gate && "verified" in gate && "passed" in gate
        && typeof gate.required === "boolean" && typeof gate.verified === "boolean" && typeof gate.passed === "boolean",
      );
      if (requiredGates.length === 0 || requiredGates.some((gate) => !gate.verified || !gate.passed))
        throw new QaControlCenterError("Every configured mandatory gate must have passing evidence before release approval.", 409, "RELEASE_GATES_INCOMPLETE");
    }
    const readinessStatus = input.decision === "APPROVE" ? "APPROVED_FOR_RELEASE" : "NOT_READY";
    const updated = await transaction.qaReleaseReport.update({
      where: { id: report.id },
      data: { readinessStatus, reviewDecision: input.decision, reviewNotes: notes, reviewedByUserId: actor.userId, reviewedAt: new Date() },
      select: { id: true, runId: true, sourceRevision: true, buildIdentifier: true, readinessStatus: true, reviewDecision: true, reviewNotes: true, reviewedByUserId: true, reviewedAt: true, summary: true, createdAt: true },
    });
    await transaction.auditLog.create({
      data: { actorId: actor.userId, action: input.decision === "APPROVE" ? "QA_RELEASE_APPROVED" : "QA_RELEASE_REJECTED", entityType: "QaReleaseReport", entityId: report.id, metadata: { sourceRevision: report.sourceRevision, decision: input.decision } },
    });
    return updated;
  });
}
