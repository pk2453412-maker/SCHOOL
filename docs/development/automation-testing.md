# Automation Engine Testing Strategy

Automation testing spans four isolated layers:
1. **`packages/automation/tests/automation.test.ts`**: Validates all 50 built-in templates, DAG cycle/handle/high-risk rejections, non-`eval` conditions & transforms, timezone cron & bounded missed-schedule recovery, bounded loop iteration, dry-run non-mutation, checkpoint delay pause/resume deduplication, separation of duties, loop-depth protection, quota caps, revoked service identity rejection, and BullMQ job secret blocking.
2. **`tests/phase26/workflow-builder-templates.test.ts`**: End-to-end service lifecycle (draft -> publish -> activate -> fork v2 -> pause), 50-template drafting, quota updates, service identities, ERP nav/widgets/quick-actions/search registration, and cross-tenant isolation.
3. **`tests/phase26/execution-security-rls-ui.test.tsx`**: Live dry-run vs real execution, human approval voting & separation of duties, School A vs School B cross-tenant blocking on executions/approvals/retries, isolated 3-school simulation report, Super Admin privacy aggregation, and React SSR rendering of `WorkflowCanvas`, templates, and `ApprovalInbox`.
4. **`packages/database/src/automation-isolation.test.ts`**: Live PostgreSQL `ENABLE`+`FORCE ROW LEVEL SECURITY` test (executed whenever `TENANT_TEST_DATABASE_URL` is configured).
