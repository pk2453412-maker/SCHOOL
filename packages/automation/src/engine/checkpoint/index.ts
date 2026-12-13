export interface ExecutionCheckpointData {
  lastCompletedNodeKey: string;
  checkpointSeq: number;
  completedNodeKeys: string[];
  nodeOutputs: Record<string, unknown>;
}

export function buildExecutionCheckpoint(input: {
  lastCompletedNodeKey: string;
  prevSeq: number;
  completedNodeKeys: string[];
  nodeOutputs: Record<string, unknown>;
}): ExecutionCheckpointData {
  return {
    lastCompletedNodeKey: input.lastCompletedNodeKey,
    checkpointSeq: input.prevSeq + 1,
    completedNodeKeys: [...new Set(input.completedNodeKeys)],
    nodeOutputs: { ...input.nodeOutputs },
  };
}

export function shouldSkipNodeFromCheckpoint(
  checkpoint: ExecutionCheckpointData | null | undefined,
  nodeKey: string,
): boolean {
  if (!checkpoint) return false;
  return checkpoint.completedNodeKeys.includes(nodeKey);
}
