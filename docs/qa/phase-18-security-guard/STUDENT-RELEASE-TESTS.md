# Phase 18 — Student Release & Guardian Verification Tests (Priority Audit)

**Target Rules Audited:**
- `apps/web/src/server/operations/front-office.service.ts` (`createGuardianPickupRequest`, `releaseStudentPickup`, `rejectStudentPickup`)
- `apps/web/src/server/operations/hostel.service.ts` (`createHostelGatePass`, `releaseHostelGatePass`)
- `apps/web/src/features/operations/FrontOfficePortal.tsx` & `apps/mobile/app/(receptionist)/pickup-releases.tsx`

---

## Student Release Verification Matrix

| Case ID | Scenario | Enforced Rule | Evidence / Result | Status |
| :--- | :--- | :--- | :--- | :--- |
| **SR-01** | Guardian pickup request requires verified `StudentGuardianRelationship` (`isAuthorizedPickup: true`, `status: "ACTIVE"`, `verifiedAt !== null`) | `createGuardianPickupRequest` rejects unlinked or non-pickup guardians (`403 GUARDIAN_LINK_REQUIRED` / `PICKUP_AUTHORIZATION_REQUIRED`) | Verified in `tests/qa/phase18-security-guard-backend.test.ts` + schema review | **PASS** |
| **SR-02** | **Revoked Guardian Block at Physical Release Time (Fixed P18-BUG-01)** | After guardian authorization is revoked (`isAuthorizedPickup: false` / `revokedAt != null`), `releaseStudentPickup()` MUST deny physical release even when request status is `REQUESTED` | Verified in `tests/qa/phase18-security-guard-backend.test.ts`: throws `403 GUARDIAN_NOT_AUTHORIZED`; Web `Verify and release` button disabled (`REVOKED — HOLD`) in `tests/qa/phase18-security-guard-web.test.tsx`; Mobile `Verify ID & Release` button disabled | **PASS** |
| **SR-03** | **Separation of Duties (Self-Release Block)** | The `guardianUserId` who submitted consent CANNOT call `releaseStudentPickup()` to verify & release the student | Verified in `tests/qa/phase18-security-guard-backend.test.ts`: throws `403 SEPARATION_OF_DUTIES` | **PASS** |
| **SR-04** | Valid release with distinct guard + `identityVerified: true` | Transitions `REQUESTED -> RELEASED`, sets `identityVerifiedAt`, `verifiedByUserId`, `releasedAt`, `releasedByUserId`, and writes `STUDENT_PICKUP_RELEASED` audit event | Verified in `tests/qa/phase18-security-guard-backend.test.ts` | **PASS** |
| **SR-05** | Duplicate release prevention | Attempting a second release after `RELEASED` or `REJECTED` is blocked | Verified in `tests/qa/phase18-security-guard-backend.test.ts` (`404 PICKUP_NOT_PENDING`) | **PASS** |
| **SR-06** | Hostel Gate Pass student release (`PICKUP_IDENTITY_MISMATCH`, leave window, active allocation, guardian check) | Re-verifies exact pickup name, active allocation, `APPROVED` leave window, and active authorized guardian in `releaseHostelGatePass` | Verified in `tests/qa/phase12-hostel-backend.test.ts` (`17/17` PASS) | **PASS** |
| **SR-07** | Live PostgreSQL + Chrome/Android E2E pickup release | Real row lock & UI flow against local DB | Unavailable on QA host (no Docker PostgreSQL / no `adb` device) | **BLOCKED** |
