# Phase 18 — Security Guard Portal Final QA Report

**Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Target Portal:** Security Guard (`FRONT_OFFICE_STAFF` / `RECEPTIONIST` RBAC roles — verified no standalone `"SECURITY_GUARD"` role key exists in `packages/permissions/src/registry/role-registry.ts`)  
**Platforms Covered:** Website (`apps/web`), PWA Shell, Android App (`apps/mobile`)

---

## 1. Executive Summary & Overall Verdict

- **Overall Automated Code & Security Verification Status:** **PASS** on all unit, backend-service, web, mobile, and security test suites (`P18-BUG-01`..`P18-BUG-05` all repaired and verified).
- **Overall Multi-Platform Runtime Verdict:** **PARTIALLY VERIFIED** — live PostgreSQL transaction locks, live PWA installation, and physical Android camera/device runtime checks are **BLOCKED** on this host due to absent Docker PostgreSQL and Android `adb`/emulator runtimes.

---

## 2. Discovered Scope & Platform Status

- **Implemented & Audited Modules:** Visitor check-in/out & opaque pass QR verification, Visitor appointments, **Student Early Pickup Release** (highest priority), **Hostel Gate Pass** verification & read-only gate checks, Lost & Found dual-control claim/return, Staff/Employee Self-Service (`/(employee)/*`), and untrusted QR scheme blocking.
- **Confirmed Absent (`NOT APPLICABLE`):** Dedicated Guard Shift rosters, Gate Vehicle entry/exit tables, Courier/Parcel handover logs, and Security Patrol/SOS Incident registers do not exist in the ERP schema or UI (explicitly flagged as unavailable in `apps/mobile/app/(receptionist)/reports.tsx`).
- **Automated Test Counts Observed:**
  - `tests/qa/phase18-security-guard-backend.test.ts` + `phase18-security-guard-web.test.tsx` + `phase12-hostel-backend.test.ts`: **3 files, 21 / 21 tests PASSED**.
  - `apps/mobile` Phase 18 + Phase 09: **2 files, 11 / 11 tests PASSED**.
  - Full `@arclivo/mobile` regression suite: **57 / 57 files, 516 / 516 tests PASSED**; `typecheck` exit `0`.
  - Security gate suite (`vitest.security.config.ts`): **7 / 7 files, 40 / 40 tests PASSED**.
  - `@arclivo/web` TypeScript check (filtered to modified/security-guard modules): `0` errors.

---

## 3. Critical Fixes & Retest Evidence

1. **Student Early Pickup Guardian Authorization Re-Check (`P18-BUG-01` — FIXED & VERIFIED):**
   - `releaseStudentPickup()` in `apps/web/src/server/operations/front-office.service.ts` now re-verifies `pickup.guardianConsentAt`, active unrevoked `StudentGuardianRelationship` (`status: "ACTIVE"`, `isAuthorizedPickup: true`, `revokedAt: null`, `verifiedAt !== null`), and active `Student` (`status: "ACTIVE"`) inside the release transaction, preventing student release after guardian revocation or by the consenting guardian (`SEPARATION_OF_DUTIES`).
2. **Hostel Gate Pass QR Branch Isolation & Leave/Guardian Verification (`P18-BUG-02` — FIXED & VERIFIED):**
   - `verifyMobileScannedCode()` (`GATE_PASS` branch in `apps/web/src/server/mobile/mobile-core.service.ts`) now enforces branch scoping (`{ branchId: { in: branchIds } }`), allows `visitors.view` read-only gate checks without granting release authority, and verifies live `HostelLeaveRequest`, `HostelAllocation`, and unrevoked `StudentGuardianRelationship`, preserving `requiresStaffIdentityCheck: true`.
3. **Web & PWA Front-Office Gate Controls (`P18-BUG-03` — FIXED & VERIFIED):**
   - Enriched `listFrontOfficeRecords()` and added `POST /api/v1/school/front-office/visitors/verify` (`verifyFrontOfficeVisitorPass`).
   - Upgraded `FrontOfficePortal.tsx` with KPI summary cards, Visitor Pass Token lookup, search/filter pills, expired-pass warnings (`CHECKED_IN (EXPIRED)`), readable Student & Guardian names with disabled release button on `REVOKED — HOLD`, and a read-only Hostel Gate Passes summary table.
4. **Android QR Scanner & Gate Pass UX (`P18-BUG-04` & `P18-BUG-05` — FIXED & VERIFIED):**
   - `apps/mobile/app/(receptionist)/visitors.tsx`: Routed `GATEPASS:` scans to `GATE_PASS` and fixed scan result labels (`Pass Valid`, `Not Found`, `Checked Out`, `Authorization Revoked`, `Pass Expired`).
   - `apps/mobile/app/(receptionist)/pickup-releases.tsx`: Added expired pass badge on Hostel Gate Passes and read-only detail `BottomSheet`.

---

## 4. Remaining Blockers

- **Docker PostgreSQL Engine Unavailable:** Prevents executing `prisma` migrations, `FOR UPDATE` row lock concurrency verification, and authenticated Playwright Web/PWA E2E scenarios.
- **Android Emulator / `adb` Device Absent:** Prevents runtime testing of `expo-camera` QR barcode scanning, hardware safe-area insets, and physical notification delivery.

---

## 5. QA Documentation Index

- [FEATURE-INVENTORY.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-18-security-guard/FEATURE-INVENTORY.md)
- [PLATFORM-COMPARISON.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-18-security-guard/PLATFORM-COMPARISON.md)
- [BUG-TRACKER.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-18-security-guard/BUG-TRACKER.md)
- [UI-AUDIT.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-18-security-guard/UI-AUDIT.md)
- [VISITOR-ENTRY-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-18-security-guard/VISITOR-ENTRY-TESTS.md)
- [GATE-PASS-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-18-security-guard/GATE-PASS-TESTS.md)
- [STUDENT-RELEASE-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-18-security-guard/STUDENT-RELEASE-TESTS.md)
- [VEHICLE-AND-DELIVERY-LOGS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-18-security-guard/VEHICLE-AND-DELIVERY-LOGS.md)
- [INCIDENT-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-18-security-guard/INCIDENT-TESTS.md)
- [CROSS-PORTAL-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-18-security-guard/CROSS-PORTAL-TESTS.md)
- [TEST-RESULTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-18-security-guard/TEST-RESULTS.md)
