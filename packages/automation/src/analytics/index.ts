import type { AutomationExecutionStatus } from "../types/index.js";

export interface AutomationMetricSummary {
  totalExecutions: number;
  completedCount: number;
  failedCount: number;
  waitingCount: number;
  cancelledCount: number;
  successRatePercent: number | null;
  averageDurationMs: number | null;
}

export function computeAutomationMetrics(
  executions: Array<{ status: AutomationExecutionStatus; durationMs?: number | null }>,
): AutomationMetricSummary {
  const totalExecutions = executions.length;
  let completedCount = 0;
  let failedCount = 0;
  let waitingCount = 0;
  let cancelledCount = 0;
  let totalDuration = 0;
  let durationSamples = 0;

  for (const ex of executions) {
    if (ex.status === "COMPLETED") completedCount += 1;
    else if (ex.status === "FAILED" || ex.status === "TIMED_OUT") failedCount += 1;
    else if (ex.status === "WAITING" || ex.status === "WAITING_FOR_APPROVAL") waitingCount += 1;
    else if (ex.status === "CANCELLED") cancelledCount += 1;

    if (typeof ex.durationMs === "number" && Number.isFinite(ex.durationMs) && ex.durationMs >= 0) {
      totalDuration += ex.durationMs;
      durationSamples += 1;
    }
  }

  const finished = completedCount + failedCount;
  return {
    totalExecutions,
    completedCount,
    failedCount,
    waitingCount,
    cancelledCount,
    successRatePercent: finished > 0 ? Math.round((completedCount / finished) * 1000) / 10 : null,
    averageDurationMs: durationSamples > 0 ? Math.round(totalDuration / durationSamples) : null,
  };
}
