export type QaResultStatus = "PASSED" | "FAILED" | "SKIPPED" | "BLOCKED" | "PENDING";
export type QaReleaseStatus = "READY_FOR_REVIEW" | "APPROVED_FOR_RELEASE" | "NOT_READY" | "BLOCKED" | "NOT_VERIFIED";

export interface QaRunCounts {
  expectedTests: number | null;
  completedTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  blockedTests: number;
  flakyTests: number;
  pendingTests: number;
}

export interface QaMetricSummary extends QaRunCounts {
  totalDiscoveredTests: number;
  totalExecutedTests: number;
  passRate: number | null;
}

export function summarizeQaRuns(
  runs: readonly QaRunCounts[],
  totalDiscoveredTests: number,
): QaMetricSummary {
  const totals = runs.reduce<QaRunCounts>(
    (sum, run) => ({
      expectedTests:
        sum.expectedTests === null || run.expectedTests === null
          ? null
          : sum.expectedTests + run.expectedTests,
      completedTests: sum.completedTests + run.completedTests,
      passedTests: sum.passedTests + run.passedTests,
      failedTests: sum.failedTests + run.failedTests,
      skippedTests: sum.skippedTests + run.skippedTests,
      blockedTests: sum.blockedTests + run.blockedTests,
      flakyTests: sum.flakyTests + run.flakyTests,
      pendingTests: sum.pendingTests + run.pendingTests,
    }),
    {
      expectedTests: runs.length > 0 ? 0 : null,
      completedTests: 0,
      passedTests: 0,
      failedTests: 0,
      skippedTests: 0,
      blockedTests: 0,
      flakyTests: 0,
      pendingTests: 0,
    },
  );
  const executed = totals.passedTests + totals.failedTests;
  return {
    ...totals,
    totalDiscoveredTests,
    totalExecutedTests: executed,
    passRate: executed === 0 ? null : totals.passedTests / executed,
  };
}

export interface QaReleaseGateInput {
  required: boolean;
  verified: boolean;
  passed: boolean;
  blocked?: boolean;
  summary: string;
}

export interface QaReleaseGate extends QaReleaseGateInput {
  key: string;
}

export interface QaReleaseEvaluation {
  status: QaReleaseStatus;
  gates: QaReleaseGate[];
  blockers: string[];
}

export function evaluateQaReleaseReadiness(
  gates: readonly QaReleaseGate[],
): QaReleaseEvaluation {
  const requiredGates = gates.filter((gate) => gate.required);
  const blocked = requiredGates.filter((gate) => !gate.verified && gate.blocked);
  const unverified = requiredGates.filter((gate) => !gate.verified);
  const failed = requiredGates.filter((gate) => gate.verified && !gate.passed);
  const blockers = [
    ...failed.map((gate) => `${gate.key}: ${gate.summary}`),
    ...unverified.map((gate) => `${gate.key}: ${gate.summary}`),
  ];

  let status: QaReleaseStatus;
  if (failed.length > 0) status = "NOT_READY";
  else if (blocked.length > 0) status = "BLOCKED";
  else if (unverified.length > 0) status = "NOT_VERIFIED";
  else status = "READY_FOR_REVIEW";

  return { status, gates: [...gates], blockers };
}

export function calculateCoverage(total: number, covered: number): number | null {
  if (total <= 0) return null;
  return Math.min(1, Math.max(0, covered / total));
}

export function classifyResult(previousStatuses: readonly QaResultStatus[], current: QaResultStatus) {
  const flaky = current === "PASSED" && previousStatuses.some((status) => status === "FAILED");
  const regression = current === "FAILED" && previousStatuses.includes("PASSED");
  return { flaky, regression };
}

export interface QaComparableResult extends Record<string, unknown> {
  testKey: string;
  testName: string;
  status: QaResultStatus;
}

export function compareQaResults(before: readonly QaComparableResult[], after: readonly QaComparableResult[]) {
  const previous = new Map(before.map((result) => [result.testKey, result]));
  const current = new Map(after.map((result) => [result.testKey, result]));
  const newlyFailed: QaComparableResult[] = [];
  const newlySkipped: QaComparableResult[] = [];
  const recovered: QaComparableResult[] = [];
  const recurring: QaComparableResult[] = [];
  const added: QaComparableResult[] = [];
  const removed: QaComparableResult[] = [];
  for (const result of after) {
    const older = previous.get(result.testKey);
    if (!older) added.push(result);
    else if (result.status === "FAILED" && older.status === "PASSED") newlyFailed.push(result);
    else if (result.status === "SKIPPED" && older.status !== "SKIPPED") newlySkipped.push(result);
    else if (result.status === "PASSED" && older.status === "FAILED") recovered.push(result);
    else if (result.status === "FAILED" && older.status === "FAILED") recurring.push(result);
  }
  for (const result of before) if (!current.has(result.testKey)) removed.push(result);
  return { newlyFailed, newlySkipped, recovered, recurring, added, removed };
}
