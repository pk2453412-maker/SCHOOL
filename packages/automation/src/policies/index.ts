export function assertExecutionQuotaAvailable(input: {
  isGlobalPaused: boolean;
  monthlyCount: number;
  maxMonthlyExecutions: number;
  activeWorkflowCount: number;
  maxActiveWorkflows: number;
  concurrentExecutions: number;
  maxConcurrentExecutions: number;
  isDryRun: boolean;
}): void {
  if (input.isGlobalPaused && !input.isDryRun) {
    throw new Error("AUTOMATION_PAUSED: School-wide automation execution is currently paused.");
  }
  if (!input.isDryRun && input.monthlyCount >= input.maxMonthlyExecutions) {
    throw new Error(
      `QUOTA_EXCEEDED: Monthly automation execution cap (${input.maxMonthlyExecutions}) reached.`,
    );
  }
  if (!input.isDryRun && input.concurrentExecutions >= input.maxConcurrentExecutions) {
    throw new Error(
      `CONCURRENCY_LIMIT: Maximum concurrent executions (${input.maxConcurrentExecutions}) active.`,
    );
  }
}

export function sanitizeAutomationPayloadForAudit(
  payload: Record<string, unknown>,
): Record<string, unknown> {
  const redactedKeys = new Set([
    "password",
    "accesstoken",
    "appsecret",
    "smtppassword",
    "apikey",
    "token",
    "secret",
    "bankaccount",
  ]);
  const safe: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (redactedKeys.has(k.toLowerCase())) {
      safe[k] = "[REDACTED]";
    } else if (typeof v === "object" && v && !Array.isArray(v)) {
      safe[k] = sanitizeAutomationPayloadForAudit(v as Record<string, unknown>);
    } else {
      safe[k] = v;
    }
  }
  return safe;
}
