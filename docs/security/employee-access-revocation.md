# Employee Separation & Tenant-Scoped Access Revocation

When an authorized user approves employee separation (`finalizeSeparationAccessRevocation` or `finalizeAccessRevocationNow: true`):

1. Employee lifecycle transitions cleanly to `RESIGNED`, `RETIRED`, `CONTRACT_ENDED`, or `TERMINATED` with recorded `employee_status_history`.
2. Active `employee_identity_cards` for that employee in that school are immediately revoked (`status = 'REVOKED'`).
3. `employee_account_links.status`, the school's `school_memberships.status`, and active `sessions` bound to `active_school_id = schoolId` are revoked immediately in the same PostgreSQL transaction.
4. Multi-school `users` rows and memberships belonging to unrelated schools remain intact (`DELETE FROM users` is never executed on separation).
5. Exit clearance items record completion timestamps and explicitly mark Phase 21/25 cross-module items as pending future implementation.
