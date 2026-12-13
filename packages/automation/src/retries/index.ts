import type { AutomationFailureClass } from "../types/index.js";

const RETRIABLE_CLASSES = new Set<AutomationFailureClass>([
  "TRANSIENT_INFRASTRUCTURE",
  "RATE_LIMIT",
  "RESOURCE_UNAVAILABLE",
]);

export function evaluateAutomationRetryPolicy(input: {
  failureClass: AutomationFailureClass;
  attemptCount: number;
  maxAttempts?: number;
}): {
  shouldRetry: boolean;
  sendToDeadLetter: boolean;
  backoffSeconds: number;
  reason: string;
} {
  if (input.failureClass === "UNKNOWN_OUTCOME") {
    return {
      shouldRetry: false,
      sendToDeadLetter: true,
      backoffSeconds: 0,
      reason: "Unknown external outcome requires reconciliation before retry; do not replay side effects blindly.",
    };
  }
  if (!RETRIABLE_CLASSES.has(input.failureClass)) {
    return {
      shouldRetry: false,
      sendToDeadLetter: true,
      backoffSeconds: 0,
      reason: `Permanent/non-retriable failure (${input.failureClass}); moved to dead-letter queue.`,
    };
  }
  const maxAttempts = input.maxAttempts ?? 4;
  if (input.attemptCount >= maxAttempts) {
    return {
      shouldRetry: false,
      sendToDeadLetter: true,
      backoffSeconds: 0,
      reason: `Max automation retry attempts (${maxAttempts}) reached; moved to dead-letter queue.`,
    };
  }
  const backoffSeconds = Math.min(1800, 15 * 3 ** Math.max(0, input.attemptCount - 1));
  return {
    shouldRetry: true,
    sendToDeadLetter: false,
    backoffSeconds,
    reason: `Transient failure (${input.failureClass}); retry scheduled in ${backoffSeconds}s.`,
  };
}
