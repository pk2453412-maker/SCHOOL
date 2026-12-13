export interface AutomationHealthSnapshot {
  activeWorkflows: number;
  queuedExecutions: number;
  waitingExecutions: number;
  openDeadLetters: number;
  quotaUtilizationPercent: number | null;
}

export function evaluateAutomationHealthStatus(
  snapshot: AutomationHealthSnapshot,
): "HEALTHY" | "DEGRADED" | "BACKLOG_HIGH" {
  if (snapshot.openDeadLetters > 25) return "DEGRADED";
  if (snapshot.queuedExecutions > 500) return "BACKLOG_HIGH";
  return "HEALTHY";
}
