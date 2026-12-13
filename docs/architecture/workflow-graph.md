# Workflow Graph Architecture

Workflow definitions (`WorkflowGraphDefinition`) separate business graph definitions from visual UI coordinates (`position: { x, y }`).

## DAG Enforcement & Validation
`validateWorkflowGraph` enforces:
1. Schema integrity (`workflowGraphSchema`).
2. Registered trigger node presence and valid node types from `AUTOMATION_NODE_REGISTRY`.
3. Rejection of forbidden high-risk keywords (`transfer_money`, `disburse_salary`, `raw_sql`, `shell_exec`, `eval_code`, etc.).
4. Source handle validation (`true`/`false`, `approved`/`rejected`, `item`/`done`, etc.).
5. Cycle detection via Kahn's topological sort (`GRAPH_CYCLE_DETECTED`); controlled iteration is supported exclusively via bounded `loop.for_each` nodes (max 200 items, max 150 steps/run).
6. Deterministic SHA-256 checksum (`graphSha256`) stored on immutable versions.
