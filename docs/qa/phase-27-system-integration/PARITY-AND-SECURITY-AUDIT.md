# Phase 27 — Security, Cross-Role Integration & Multi-Platform Parity Audit

---

## 1. Phase 27 Defects Discovered & Fixed (`packages/api-client` + Mobile Parent Fees)

| Bug ID | Severity | Area | Root Cause | Fix Applied | Regression Coverage | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **P27-BUG-01** | **HIGH (P1)** | Mobile Parent Fees (`packages/api-client/src/index.ts` -> `MOBILE_ENDPOINTS.parentFeeLedger`) | `parentFeeLedger(studentId)` returned `/api/v1/school/fees/students/${id}` without the `/ledger` suffix, whereas the real Next.js handler lives at `apps/web/src/app/api/v1/school/fees/students/[id]/ledger/route.ts` (`/api/v1/school/fees/students/${id}/ledger`, matching Web `ParentFeePanel` & `ParentDashboardView` and Mobile Cashier ledger). Every Mobile Parent Fee Ledger fetch would hit **404 Not Found** in production, masked in unit tests by a matching 404 URL stub in `mobile-parent-workflows.test.tsx`. | Updated `MOBILE_ENDPOINTS.parentFeeLedger` to append `/ledger` and aligned the mock in `apps/mobile/tests/mobile-parent-workflows.test.tsx` (`L443`). | `tests/qa/phase27-system-integration.test.ts` (`4/4 PASS` validating every `MOBILE_ENDPOINTS` path against Next.js `route.ts` files) & `apps/mobile/tests/mobile-parent-workflows.test.tsx` (`8/8 PASS`). | **FIXED & VERIFIED** |
| **P27-BUG-02** | **MEDIUM (P2)** | Dead Transport API Contract Keys (`packages/api-client/src/index.ts` -> `transportStopById`, `transportRouteById`) | `MOBILE_ENDPOINTS` exported `transportStopById` (`/api/v1/school/transport/stops/[stopId]`) and `transportRouteById` (`/api/v1/school/transport/routes/[routeId]`) with zero backend `route.ts` handlers and zero callers in Web or Mobile (`transport-extended.service.ts` uses `/stops`, `/routes`, `/routes/[routeId]/stops`, and `/routes/[routeId]/replace-vehicle`). | Removed both orphaned unbacked keys from `MOBILE_ENDPOINTS` so `@arclivo/api-client` exposes only live server-backed routes. | `tests/qa/phase27-system-integration.test.ts` confirms 100% `MOBILE_ENDPOINTS` <-> Next.js `route.ts` parity. | **FIXED & VERIFIED** |

---

## 2. Security & Tenant-Isolation Verification Summary

- **Platform vs. School Separation (`tests/qa/phase27-system-integration.test.ts`, `vitest.security.config.ts`, `apps/mobile/tests/phase27-mobile-system-integration.test.ts`):**
  - All `28` role templates split strictly into `2` `PLATFORM` (`SUPER_ADMIN`, `SALES_EXECUTIVE`) and `26` `SCHOOL` roles.
  - Zero `SCHOOL` role templates contain any `platform.*` permission key; policy evaluator rejects `PLATFORM` scope checks for `SCHOOL` actors (`policy-evaluator.test.ts` — `16/16 PASS`).
  - `isRouteAuthorizedForSession()` rejects `/(platform)` routes on all Mobile sessions (`phase27-mobile-system-integration.test.ts` — `1/1 PASS`), and isolates `/(student)`, `/(parent)`, `/(teacher)`, `/(admin)`, `/(owner)`, `/(roles)/driver`, `/(roles)/hostel`, and `/(accountant)`.
  - `SUPER_ADMIN` enforces `requiresTwoFactor: true`, `delegationRestricted: true`, and `15`-minute fresh MFA (`(platform)/layout.tsx` & `platform-authorization.service.ts`).
- **Sensitive Data & API Privacy:**
  - Verified across Phases 17–26 and `test:security` (`7` files, `40/40 PASS`): storage path traversal validation, password hashing, student confidential medical/counselling notes gated behind `students.view_sensitive` (`employees.view_sensitive` for employee blood group/emergency contacts), and unindexed draft website previews (`/preview/website/[token]`).
- **Live PostgreSQL RLS Verification:** **BLOCKED** — PostgreSQL (`127.0.0.1:55432` and `5432`) is offline (`TcpTestSucceeded=False`); schema defines `103` continuous migrations (`migration.sql` verified on disk), including unapplied Phase 11 admission migration (`20270514000000_admission_branch_sessions`).

---

## 3. Connected End-to-End Cross-Role Workflows (Layer Verification Status)

| Connected Journey | Connected Modules & Roles | Code / Unit / API Contract Status | Live PostgreSQL E2E Status |
| :--- | :--- | :--- | :--- |
| **Admissions -> Student -> Parent** | Public intake / Enquiry (`ADMISSIONS_COORDINATOR`) -> `Student` enrollment -> `Parent` linked guardian access | API routes, schemas & mobile tests PASS | **BLOCKED** (DB offline) |
| **Attendance -> Alerts -> Reports** | `TEACHER` mark attendance (`APPROVED_LEAVE` preserved) -> `PARENT`/`STUDENT` dashboard -> `PRINCIPAL`/`COORDINATOR` metrics | Mobile & helper suites PASS | **BLOCKED** (DB offline) |
| **Examinations -> Marks -> Report Cards / Admit QR** | `EXAM_CONTROLLER` seating solver/grading -> `TEACHER` marks -> `STUDENT`/`PARENT` report card PDF & QR | `packages/examinations` & security tests PASS (`vitest.phase22` partial `2/3` files due to `react` resolution) | **BLOCKED** (DB offline) |
| **Fees -> Checkout -> Cashier -> Receipt PDF** | `ACCOUNTANT`/`FEE_COLLECTOR` -> `FeeCollectionDesk` / Mobile FIFO -> `verifyClaimedPayment` PDF -> `PARENT` Fee Ledger (`P27-BUG-01` fixed) & checkout | Finance/Mobile/API-contract tests PASS | **BLOCKED** (DB & payment sandbox offline) |
| **Transport -> Trips -> Driver -> Parent** | `TRANSPORT_MANAGER` routes/stops/trips -> `TRANSPORT_DRIVER` checklist & GPS -> `PARENT` bus status | Transport/Driver/Mobile suites PASS | **BLOCKED** (DB & physical GPS offline) |
| **Hostel -> Gate Pass -> Security -> Parent** | `HOSTEL_WARDEN` allocation & pass -> `PARENT` consent -> `FRONT_OFFICE_STAFF` QR release & revocation check | Hostel/Security-Guard/Parent suites PASS | **BLOCKED** (DB & camera QR offline) |
| **HR -> Attendance -> Payroll -> Employee Self-Service** | `HR_MANAGER` transfers & approvals -> `EMPLOYEE` self-service punch, leave, payslips & documents | HR & mobile self-service suites PASS | **BLOCKED** (DB offline) |
| **Website Builder -> Approval -> Public School Site** | `WEBSITE_MANAGER` draft (`request_publication`) -> `PRINCIPAL`/`SCHOOL_ADMIN` publish -> `/(sites)/sites/[schoolSlug]` | Builder (`12/13` initial + `1/1` isolated `editor-drag-drop` retest), mobile CMS & public SSR suites PASS | **BLOCKED** (DB offline) |

---

## 4. Website, PWA & Android Parity + Build Readiness

- **Website (`/portal/*`, `/admin/*`, `/partner/*`, `/sites/[schoolSlug]`):** Comprehensive coverage across all implemented modules. Full `@arclivo/web` TypeScript & `pnpm --filter @arclivo/web build` (`next build --webpack`) remain **BLOCKED** on this host: `next build --webpack` stalled >24 min at `Creating an optimized production build ...` on Windows/OneDrive, and Phase 10–12 reports record pre-existing TypeScript diagnostics in unrelated support/CRM modules (`admin/support/*`, `sales-crm.service.ts`).
- **PWA (School `/manifest.webmanifest` + `/public/sw.js` + White-Label iPhone PWA `/app/[schoolSlug]`):** Verified in `phase27-system-integration.test.ts` (`4/4 PASS`): Portal manifest enters `/portal/` (`standalone`), white-label manifests scope `/app/[slug]/`, and service workers exclude `/api/`, `/portal/`, `/admin/` from offline cache and require explicit `ACTIVATE_APPROVED_UPDATE` handoff. Platform Admin PWA is **NOT APPLICABLE**. Real Safari/Chrome install, push & offline browser lifecycle remain **BLOCKED**.
- **Android (`apps/mobile`, `424` TSX files across `20` groups):**
  - TypeScript (`@arclivo/mobile lint`: `tsc --noEmit`) **PASS** (`0` errors).
  - Mobile Vitest suite (`pnpm --filter @arclivo/mobile test`) **PASS** (`64/64` files, `529/529` tests, including `phase27-mobile-system-integration.test.ts` + repaired `mobile-parent-workflows.test.tsx`).
  - Signing guard in `apps/mobile/android/app/build.gradle` enforces `ARCLIVO_REQUIRE_RELEASE_SIGNING` + `signingConfigs.release`.
  - **Build / Signing / Device Status:** **NOT BUILT / BLOCKED on current checkout** — `APK_FILES=0` under `apps/mobile/android/app/build` (though `5` Hermes `.hbc` bundles exist under `apps/mobile/dist`), `ANDROID_HOME` & `ANDROID_SDK_ROOT` are unset, `adb` and `local.properties` are absent, and release keystore is not configured.
