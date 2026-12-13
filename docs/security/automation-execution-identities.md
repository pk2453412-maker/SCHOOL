# Automation Scoped Execution Service Identities

Background and recurring workflows execute under scoped `AutomationServiceIdentity` records constrained strictly to explicit school permissions (`allowedPermissions`) and action types (`allowedActionTypes`) — **never Super Admin or unrestricted bypass credentials**.

- **Permission Intersection**: `assertAutomationActionAuthorized` verifies both actor permissions AND `serviceIdentityPermissions` before running every node.
- **Immediate Revocation**: Revoking an identity (`isRevoked = true`) immediately halts execution (`EXECUTION_BLOCKED`) across pending queues and worker loops.
- **Per-School Quotas & Kill-Switch**: `AutomationExecutionLimit` caps active workflows, monthly runs, concurrent executions, and steps per run, with emergency `isGlobalPaused` control.
