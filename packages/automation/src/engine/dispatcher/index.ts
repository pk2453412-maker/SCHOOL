import crypto from "node:crypto";

export function buildExecutionIdempotencyKey(input: {
  schoolId: string;
  workflowVersionId: string;
  triggerEventId: string;
}): string {
  return crypto
    .createHash("sha256")
    .update(`${input.schoolId.toLowerCase()}|${input.workflowVersionId}|${input.triggerEventId}`)
    .digest("hex")
    .slice(0, 48);
}

export function buildNodeIterationIdempotencyKey(input: {
  executionId: string;
  nodeKey: string;
  iterationKey: string;
}): string {
  return `${input.executionId}:${input.nodeKey}:${input.iterationKey}`;
}

export function matchesTriggerFilter(
  filterJson: Record<string, unknown> | null | undefined,
  payload: Record<string, unknown>,
): boolean {
  if (!filterJson) return true;
  for (const [k, expected] of Object.entries(filterJson)) {
    if (expected === undefined || expected === null) continue;
    if (payload[k] !== expected) return false;
  }
  return true;
}
