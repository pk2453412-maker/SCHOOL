# Workflow Human Approvals Governance

Human review nodes (`approval.human_review`) enforce strict accountability across multi-step approvals:

- **Separation of Duties**: `assertApproverAuthorizedForRequest` blocks both workflow authors and triggering actors from self-approving approval gates (`SEPARATION_OF_DUTIES`).
- **Snapshot Integrity**: Every `auto_approval_requests` row hashes its proposed action payload (`proposedSnapshotHash`); any tampering prior to sign-off aborts execution (`APPROVAL_SNAPSHOT_TAMPERED`).
- **No Auto-Approval on Timeout**: Expired approval requests transition strictly to `EXPIRED` and never resume downstream approved branches.
- **Sequential & Multi-Approver Thresholds**: `resolveApprovalThresholdOutcome` preserves `PENDING` until required votes accumulate while preventing duplicate per-user votes via unique `(school_id, approval_request_id, approver_user_id)` constraints.
