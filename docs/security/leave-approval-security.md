# Leave Approval Security & Separation of Duties

- **Workflow State Enforcement**: `assertValidLeaveTransition` limits allowed transitions cleanly across `DRAFT`, `SUBMITTED`, `PENDING_APPROVAL`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`, `WITHDRAWN`, `CANCELLATION_REQUESTED`, `CANCELLED`, and `COMPLETED`.
- **Self-Approval Prevention**: `assertSeparationOfDutiesApproval` blocks any actor whose `userId` matches `submittedByUserId` from approving or rejecting their own request (`403 SELF_APPROVAL_BLOCKED`), unless `allowSelfApproval` is explicitly configured in the school's reviewed policy.
- **Permission Separation**: Request submission (`leave.apply`) stays cleanly isolated from multi-step approval authority (`leave.approve`) and HR balance administration (`leave.adjust_balance`).
