import type { CommDeliveryStatus, CommFailureClass } from "../types/index.js";

const DELIVERY_RANK: Record<CommDeliveryStatus, number> = {
  PENDING: 1,
  QUEUED: 2,
  SENDING: 3,
  PROVIDER_ACCEPTED: 4,
  DELIVERED: 5,
  READ: 6,
  FAILED: 5,
  BOUNCED: 6,
  SUPPRESSED: 6,
  CANCELLED: 6,
  EXPIRED: 6,
};

/**
 * Prevents out-of-order webhooks (e.g. a delayed "sent" event arriving after "read")
 * from regressing authoritative message delivery state.
 */
export function resolveMonotonicDeliveryStatus(
  current: CommDeliveryStatus,
  incoming: CommDeliveryStatus,
): { shouldUpdate: boolean; nextStatus: CommDeliveryStatus } {
  if (current === incoming) {
    return { shouldUpdate: false, nextStatus: current };
  }
  if (
    current === "BOUNCED" ||
    current === "SUPPRESSED" ||
    current === "CANCELLED" ||
    current === "READ"
  ) {
    return { shouldUpdate: false, nextStatus: current };
  }
  if (incoming === "FAILED" || incoming === "BOUNCED") {
    if (current === "DELIVERED") {
      return { shouldUpdate: false, nextStatus: current };
    }
    return { shouldUpdate: true, nextStatus: incoming };
  }
  if (DELIVERY_RANK[incoming] > DELIVERY_RANK[current]) {
    return { shouldUpdate: true, nextStatus: incoming };
  }
  return { shouldUpdate: false, nextStatus: current };
}

export function evaluateRetryPolicy(input: {
  failureClass: CommFailureClass;
  attemptCount: number;
  maxAttempts?: number;
}): { shouldRetry: boolean; nextDelaySeconds: number; reason: string } {
  const maxAttempts = input.maxAttempts ?? 4;
  if (
    input.failureClass === "PERMANENT_INVALID_RECIPIENT" ||
    input.failureClass === "POLICY_REJECTED" ||
    input.failureClass === "AUTH_ERROR" ||
    input.failureClass === "WINDOW_EXPIRED" ||
    input.failureClass === "BUDGET_EXCEEDED" ||
    input.failureClass === "CHANNEL_DISABLED" ||
    input.failureClass === "NONE"
  ) {
    return {
      shouldRetry: false,
      nextDelaySeconds: 0,
      reason: `Permanent/non-retriable failure classification: ${input.failureClass}.`,
    };
  }
  if (input.attemptCount >= maxAttempts) {
    return {
      shouldRetry: false,
      nextDelaySeconds: 0,
      reason: `Max delivery attempts (${maxAttempts}) reached.`,
    };
  }
  // Bounded exponential backoff: 30s, 120s, 480s, 1920s
  const nextDelaySeconds = Math.min(3600, 30 * 4 ** Math.max(0, input.attemptCount - 1));
  return {
    shouldRetry: true,
    nextDelaySeconds,
    reason: `Transient failure (${input.failureClass}); retry scheduled in ${nextDelaySeconds}s.`,
  };
}
