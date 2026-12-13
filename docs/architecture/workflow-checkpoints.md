# Workflow Checkpoints & Durable Wait States

No workflow worker ever sleeps Node.js threads for delays or approvals.

## Durable Pause & Recovery
- `delay.wait` and `wait.for_event` persist rows inside `auto_wait_states` with explicit `resumeAt` and `timeoutAt` deadlines, marking `AutomationExecution.status = "WAITING"`.
- After every node execution completes, `buildExecutionCheckpoint` records `lastCompletedNodeKey`, monotonic `checkpointSeq`, `completedNodeKeys`, and sanitized `nodeOutputs` inside `auto_execution_checkpoints`.
- When resuming from a delay, approval, or transient failure, `shouldSkipNodeFromCheckpoint` skips already completed nodes so external notifications and tasks are never duplicated.
