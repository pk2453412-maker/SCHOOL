# Workflow Execution Lifecycle & Loops

Executions transition strictly through validated finite states (`assertValidExecutionTransition`):
`QUEUED -> RUNNING -> (WAITING | WAITING_FOR_APPROVAL | RETRY_SCHEDULED | COMPLETED | FAILED | CANCELLED | TIMED_OUT)`

## Loop & Step Safety
- Controlled iteration uses `loop.for_each` with hard caps: max 200 items per iteration (`maxIterationItems`), bounded step count (`maxStepsPerRun` default 150), and per-item idempotency key construction (`auto:${executionId}:${nodeId}:${iterationKey}`).
- Recursive workflow chains check `eventDepth <= 3` (`assertEventDepthWithinLimit`) before enqueueing nested triggers, eliminating cascading event storms.
