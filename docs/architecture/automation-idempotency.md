# Automation Idempotency Guarantees

Every side-effecting step enforces multi-layer deduplication:
1. Execution requests bind `(school_id, idempotency_key)` uniquely on `auto_executions` (`evt:${schoolId}:${workflowId}:${eventName}:${aggregateId}`).
2. Node execution steps use `(school_id, execution_id, node_key, iteration_key)` unique keys on `auto_node_executions`.
3. Created administrative tasks upsert safely via `(school_id, business_key)` on `auto_tasks`.
4. Outbound communication dispatches pass `auto:${executionId}:${nodeKey}:${iterationKey}` directly into Phase 25's `comm_outbound_messages` unique constraint.
5. `UNKNOWN_OUTCOME` failures move directly to `auto_dead_letters` rather than blind automatic side-effect replay (`evaluateAutomationRetryPolicy`).
