import type { AutomationExecutionStatus } from "../../types/index.js";

const VALID_EXECUTION_TRANSITIONS: Record<
  AutomationExecutionStatus,
  readonly AutomationExecutionStatus[]
> = {
  QUEUED: ["RUNNING", "CANCELLED", "FAILED"],
  RUNNING: [
    "WAITING",
    "WAITING_FOR_APPROVAL",
    "RETRY_SCHEDULED",
    "COMPLETED",
    "PARTIALLY_COMPLETED",
    "FAILED",
    "CANCELLED",
    "TIMED_OUT",
  ],
  WAITING: ["RUNNING", "COMPLETED", "CANCELLED", "TIMED_OUT", "FAILED"],
  WAITING_FOR_APPROVAL: ["RUNNING", "COMPLETED", "CANCELLED", "TIMED_OUT", "FAILED"],
  RETRY_SCHEDULED: ["RUNNING", "FAILED", "CANCELLED"],
  COMPLETED: [],
  PARTIALLY_COMPLETED: ["RUNNING"],
  FAILED: ["RETRY_SCHEDULED", "RUNNING"],
  CANCELLED: [],
  TIMED_OUT: [],
};

export function assertValidExecutionTransition(
  from: AutomationExecutionStatus,
  to: AutomationExecutionStatus,
): void {
  if (!VALID_EXECUTION_TRANSITIONS[from].includes(to)) {
    throw new Error(`Invalid execution state transition from ${from} to ${to}.`);
  }
}

export function assertEventDepthWithinLimit(input: {
  eventDepth: number;
  maxDepth?: number;
  correlationId: string;
}): void {
  const maxDepth = input.maxDepth ?? 3;
  if (input.eventDepth > maxDepth) {
    throw new Error(
      `LOOP_PROTECTION_TRIGGERED: Event causation chain (${input.correlationId}) exceeded max recursion depth (${maxDepth}).`,
    );
  }
}
