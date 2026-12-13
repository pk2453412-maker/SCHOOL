# Security — Guardian Access Control & Verification Policy

## Authorization Invariants
- Knowing a student's name, admission number, or sharing a phone number never grants guardian portal access automatically.
- Parent invitations require an active, non-revoked `student_guardian_relationships` row authorizing `PORTAL_LINK` (`canViewAcademic || canViewFees || canReceiveNotifications`).
- Granular per-child relationship permissions (`can_access_academics`, `can_access_attendance`, `can_access_fees`, `can_receive_notifications`, `is_emergency_contact`, `is_authorized_pickup`) are evaluated cleanly by `evaluateGuardianRelationshipAccess`.
- Revoking a guardian relationship (`REVOKED`) logs an audit event (`GUARDIAN_ACCESS_REVOKED`) and suspends `guardian_account_links` automatically if no active child relationships remain.
- `getGuardianDetail` applies the caller's school branch boundary (`hasSchoolWideAccess` vs `authorizedBranchIds`) so branch-scoped staff cannot view linked siblings enrolled exclusively at unauthorized branches.
- Provisioning reuses Phase 04 expiring verification invitations (`createSchoolInvitation`) without shared default passwords and never returns `verificationToken` in HTTP responses.
