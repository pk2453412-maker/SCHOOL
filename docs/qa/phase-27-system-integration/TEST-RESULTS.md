# Phase 27 — Commands Run & Exact Observed Results

**Audit Host:** Windows (`c:\Users\pk245\OneDrive\Desktop\f-school\SCHOOL`, git `main` pulled at `72b0671`, plus Phase 26 & 27 verified edits).  
**Infrastructure Check:** `Test-NetConnection 127.0.0.1` -> Port `55432`: `False`, Port `5432`: `False`; `ANDROID_HOME`: empty; `ANDROID_SDK_ROOT`: empty; `adb`: not on PATH; `apps/mobile/android/local.properties`: `False`; `apps/mobile/android/app/build` `.apk`/`.aab`: `0` files.

---

## 1. Post-Edit Verification Runs Executed in Phase 27

| Check / Suite | Exact Command | Outcome & Observed Counts | Exit Code | Status |
| :--- | :--- | :--- | :---: | :--- |
| **Phase 27 System Integration & API Contract Suite** | `pnpm vitest run tests/qa/phase27-system-integration.test.ts` | `1` file passed (`4/4` tests): 28 roles isolation, **100% `MOBILE_ENDPOINTS` -> Next.js `route.ts` resolution**, Website & iPhone PWA manifests/SW privacy, Android signing & `103` migrations | `0` | **PASS** |
| **Mobile TypeScript Check** | `pnpm --filter @arclivo/mobile lint` (`tsc --noEmit`) | `0` TypeScript errors across all `apps/mobile` sources & tests (after `unreadNotificationCount` fix in `phase27-mobile-system-integration.test.ts`) | `0` | **PASS** |
| **Full Mobile Test Suite (Uncontended)** | `pnpm --filter @arclivo/mobile test` (`vitest run --config vitest.config.ts`) | **`64` passed (`64`) files, `529` passed (`529`) tests** (includes `phase27-mobile-system-integration.test.ts` `1/1`, `mobile-parent-workflows.test.tsx` `8/8` on `/ledger`, `phase12-hostel-workspace.test.tsx` `8/8`, Driver, Transport, HR, Accountant, Librarian, Principal, VP, Coordinator, Owner, Teacher, Student, Inventory, Cashier, Security, Nurse, Sports, Counsellor, White-Label) | `0` | **PASS** |
| **Mobile Route Policy Unit Suite** | `pnpm --filter @arclivo/mobile exec vitest run tests/phase27-mobile-system-integration.test.ts` | `1` passed (`1`) file, `1` passed (`1`) test (`/(platform)` blocked; Student/Parent/Driver/Warden/Owner shells isolated) | `0` | **PASS** |
| **Security Release Gates** | `pnpm test:security` (`vitest run --config vitest.security.config.ts`) | `7` passed (`7`) files, `40` passed (`40`) tests (`storage`, `permissions`, `auth`, `phase30-security-release-gates`, `website-portal-v2`, `student-document-studio-security`) | `0` | **PASS** |
| **Visual & Responsive Route Inventory Gate** | `pnpm qa:responsive:check` (`vitest run --config vitest.visual.config.ts`) | `1` passed (`1`) file, `10` passed (`10`) tests | `0` | **PASS** |
| **Student ID Card & Certificate PDF Artifacts** | `pnpm vitest run --config vitest.documents.config.ts` | `1` passed (`1`) file, `1` passed (`1`) test (`qa/phase3-document-artifacts.qa.ts`) | `0` | **PASS** |
| **Librarian Web & Mobile Suites** | `pnpm vitest run --config vitest.librarian.config.ts` | `8` passed (`8`) files, `49` passed (`49`) tests | `0` | **PASS** |
| **QA Control Center Suite** | `pnpm vitest run --config vitest.qa-control.config.ts` | `8` passed (`8`) files, `25` passed (`25`) tests | `0` | **PASS** |
| **Website Builder Package Suite** | `pnpm --filter @arclivo/website-builder test` | **Partial / Timeout on full batch:** `12` passed \| `1` failed (`13` files), `63` passed \| `1` failed (`64` tests) due to `5000ms` timeout on `tests/editor-drag-drop-and-limits.test.tsx:74`; **isolated re-run** `pnpm --filter @arclivo/website-builder exec vitest run tests/editor-drag-drop-and-limits.test.tsx` **PASSED `1/1` file (`3/3` tests, `5435ms`)** | `1` (full batch) / `0` (isolated retest) | **PARTIALLY VERIFIED** |
| **Phase 22 Examinations Suite (Root)** | `pnpm vitest run --config vitest.phase22.config.ts` | `2` passed \| `1` failed (`3` files), `3` passed (`3` runnable tests): `marks-grading-calculations.test.ts` (`1/1`) & `exams-scheduling-seating.test.ts` (`2/2`) passed; `results-reportcards-security-ui.test.tsx` failed to transform/import (`Cannot find package 'react'`) | `1` | **FAIL (Harness React Resolution)** |
| **Phase 26 Platform Admin Modules (Pre-`api-client` Edit)** | `pnpm vitest run tests/qa/phase26-platform-admin-backend.test.ts apps/web/src/features/platform/phase26-platform-admin-web.test.tsx packages/billing packages/permissions` + white-label/marketing/platform sweep + `@arclivo/web tsc` filter | `9` files `62/62` passed + `23` files `124/124` passed + `0` Phase 26 TypeScript errors | `0` | **PASS (Phase 26 Scope)** |
| **Web Production Build** | `pnpm --filter @arclivo/web build` (`next build --webpack`) | Progressed to `Creating an optimized production build ...`; cancelled after >24 min without completing `.next` bundle on Windows/OneDrive | Cancelled / Timeout | **BLOCKED** |
| **Web ESLint (Full `apps/web`)** | `pnpm --filter @arclivo/web lint` (`eslint .`) | Cancelled after >10 min stall under OneDrive workspace contention | Cancelled | **BLOCKED / NOT COMPLETED** |
| **PostgreSQL / Playwright / Android APK** | Env & port probes (`Test-NetConnection`, `Get-Command adb`, `apps/mobile/android/app/build`) | DB ports closed (`False`), `ANDROID_HOME` & `adb` absent, `APK_FILES=0` | N/A | **BLOCKED** |
