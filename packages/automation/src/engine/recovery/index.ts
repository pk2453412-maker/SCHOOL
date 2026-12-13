export function isWorkerLeaseExpired(leaseUntil: Date | string | null | undefined, now = new Date()): boolean {
  if (!leaseUntil) return true;
  const d = leaseUntil instanceof Date ? leaseUntil : new Date(leaseUntil);
  if (Number.isNaN(d.getTime())) return true;
  return now.getTime() >= d.getTime();
}

export function buildWorkerLeaseWindow(workerId: string, leaseSeconds = 120, now = new Date()) {
  return {
    workerLeaseOwner: workerId,
    workerLeaseUntil: new Date(now.getTime() + leaseSeconds * 1000),
  };
}

export function planCrashRecoveryResume(input: {
  executionStatus: string;
  latestCheckpoint?: { lastCompletedNodeKey: string; checkpointSeq: number } | null;
}): { canResume: boolean; reason: string } {
  if (
    input.executionStatus === "COMPLETED" ||
    input.executionStatus === "CANCELLED"
  ) {
    return {
      canResume: false,
      reason: `Execution is terminal (${input.executionStatus}) and cannot be re-run without creating a new execution.`,
    };
  }
  return {
    canResume: true,
    reason: input.latestCheckpoint
      ? `Resuming cleanly from checkpoint #${input.latestCheckpoint.checkpointSeq} (${input.latestCheckpoint.lastCompletedNodeKey}).`
      : "No prior completed checkpoint; safely starting execution from root trigger.",
  };
}
