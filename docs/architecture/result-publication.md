# Secure Result Approval & Publication Workflow

## Publication Pipeline
- `ResultCalculationRun` transitions through `QUEUED -> VALIDATING -> CALCULATING -> REVIEW_REQUIRED | COMPLETED` without ever publishing results automatically.
- `ResultApproval` binds approval strictly to the computed `ResultVersion.versionHash`.
- `ResultPublication` supports immediate release and future-dated BullMQ scheduled release (`EXAMINATIONS_QUEUE_NAME`) with cancellation support (`RESULT_PUBLICATION_CANCELLED`).
- Notifications alert authorized students and guardians with `canAccessAcademics = true` via safe portal links without leaking marks inside email subjects or in-app titles.
- PostgreSQL triggers `trg_immutable_published_results` prevent mutating or deleting released result rows.
