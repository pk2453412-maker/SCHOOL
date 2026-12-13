# Phase 17 Architecture — Student & Parent Account Provisioningfoundation

## Centralized Phase 04 Invitation Integration
Student and guardian accounts reuse `@arclivo/auth`'s `createSchoolInvitation` and expiring verification tokens (`EMAIL_VERIFICATION` / `PHONE_VERIFICATION`).

## Security & Reuse Rules
1. **Zero Shared Passwords**: Default or hardcoded passwords are never generated or stored.
2. **No Token Exposure**: `provisionStudentOrGuardianAccountInvite` invokes `createSchoolInvitation` server-side and returns `{ accountType, status, deliveryStatus }` without ever returning `verificationToken` in HTTP responses or audit metadata.
3. **Guardian Authorization Gate**: Parent invitations require an existing non-revoked `student_guardian_relationships` row authorizing `PORTAL_LINK` (`canViewAcademic || canViewFees || canReceiveNotifications`).
4. **Student Lifecycle Gate**: `WITHDRAWN`, `TRANSFERRED`, and `ARCHIVED` students are blocked from new account invitations (`409 INVALID_LIFECYCLE_STATUS`).
5. **Existing Account Reuse**: Before calling `createSchoolInvitation`, `provisionStudentOrGuardianAccountInvite` checks `users.normalized_email` so parents with children across branches or schools cleanly link to a verified `school_memberships` record (`PARENT` or `STUDENT`) via `student_account_links` / `guardian_account_links`.
6. **Bulk Import Safeguard**: CSV and Excel imports create student and guardian profile records only; active portal logins are never auto-created during bulk import.
7. **SMTP Honesty**: Email delivery passes through `executeStudentBackgroundJob("students.send-account-invitation", ...)`, returning `DEFERRED_NO_SMTP` whenever `SMTP_HOST`/`SMTP_FROM` are absent.
