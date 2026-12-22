# 04 — Automated Tests, Android & PWA Build Verification (Phase 09)

Executed after final source edits (`apps/mobile/app/(receptionist)/visitors.tsx` & `apps/mobile/tests/phase09-receptionist.test.tsx`).

| Check / Target | Exact Command | Status | Verified Result |
| --- | --- | --- | --- |
| Mobile TypeScript | `pnpm --filter @arclivo/mobile typecheck` | PASS | `EXIT=0` (`0` errors) |
| Mobile ESLint (Phase 09 modified scope) | `pnpm --filter @arclivo/mobile exec eslint "app/(receptionist)/**/*.tsx" "app/(roles)/reception.tsx" "src/features/receptionist/**/*.ts" "src/features/receptionist/**/*.tsx" "src/navigation/route-policy.ts" "src/navigation/guards.ts" "src/features/workspace/role-registry.ts" "src/permissions/role-capabilities.ts" "tests/phase01-12-role-foundation.test.ts" "tests/phase09-receptionist.test.tsx"` | PASS | `0 errors, 1 warning` (pre-existing unused `_role` param warning at `src/permissions/role-capabilities.ts:914:3`) |
| Full Mobile Vitest Suite | `pnpm --filter @arclivo/mobile test` | PASS | **`38 passed (38)`** files, **`196 passed (196)`** tests (`11.82s`, `EXIT=0`), including **`8 tests`** in `tests/phase09-receptionist.test.tsx` (`931ms`) & **`7 tests`** in `tests/phase01-12-role-foundation.test.ts` (`13ms`) |
| `@arclivo/api-client` Typecheck & Tests | `pnpm --filter @arclivo/api-client typecheck` & `pnpm --filter @arclivo/api-client test` | PASS | `EXIT=0`, **`1 passed (1)`** file, **`5 passed (5)`** tests (`682ms`) |
| `@arclivo/operations` Typecheck & Tests | `pnpm --filter @arclivo/operations exec tsc --noEmit` & `vitest run --root ../.. packages/operations/tests/operations-core.test.ts` | PASS | `OPS_TS_EXIT=0`, **`1 passed (1)`** file, **`14 passed (14)`** tests (`868ms`) |
| `@arclivo/cms` Typecheck & Tests | `pnpm --filter @arclivo/cms typecheck` & `vitest run --root ../.. packages/cms/tests/phase14-cms-and-intake.test.tsx` | PASS | `EXIT=0`, **`1 passed (1)`** file, **`9 passed (9)`** tests (`1.79s`) |
| `@arclivo/permissions` Typecheck & Tests | `pnpm --filter @arclivo/permissions typecheck` & `vitest run --root ../.. packages/permissions/src/engine/policy-evaluator.test.ts packages/permissions/src/registry/school-provisioning-permissions.test.ts` | PASS | `EXIT=0`, **`2 passed (2)`** files, **`17 passed (17)`** tests (`626ms`) |
| Web TypeScript (filtered Phase 09 backend files) | `pnpm --filter @arclivo/web exec tsc --noEmit 2>&1 \| Select-String -Pattern "mobile-dashboards\|dashboards/\[role\]\|admissions-intake\|admission-enquiries\|contact-enquiries"` | PASS (Phase 09 lines) | `0` errors in `getMobileReceptionistDashboard()` (`L1853+`), `dashboards/[role]/route.ts`, `admissions-intake.service.ts`, `admission-enquiries/route.ts`, and `contact-enquiries/route.ts` (`2` pre-existing errors remain at `mobile-dashboards.service.ts:650`; full unfiltered `@arclivo/web` TypeScript outside this filter was not checked as 0) |
| Web ESLint (5 Phase 09 backend files) | `pnpm --filter @arclivo/web exec eslint "src/server/mobile/mobile-dashboards.service.ts" "src/app/api/v1/mobile/dashboards/[role]/route.ts" "src/server/cms/admissions-intake.service.ts" "src/app/api/v1/school/cms/admission-enquiries/route.ts" "src/app/api/v1/school/cms/contact-enquiries/route.ts"` | PASS | `WEB_ESLINT_EXIT=0`, `0 errors, 5 warnings` (all 5 pre-existing unused imports at `mobile-dashboards.service.ts:44-71`) |
| Web Mobile Core Unit Tests | `pnpm --filter @arclivo/web exec vitest run src/server/mobile/mobile-core.service.test.ts` | PASS | `WEB_MOBILE_TEST_EXIT=0`, **`1 passed (1)`** file, **`2 passed (2)`** tests (`247ms`) |
| Android Hermes JS Bundle Export | `pnpm --filter @arclivo/mobile export:android` | PASS | `EXPORT_ANDROID_EXIT=0`, `dist/android/_expo/static/js/android/entry-7c712eecbdf310e18c48c8642daac383.hbc` (`8.1MB`, `3477 modules`, `Assets (28)`, `metadata.json (1.9KB)`, `Android Bundled 18414ms`) |
| Docker Engine & PostgreSQL Port Probe (`127.0.0.1:55432`) | `docker info` & `Test-NetConnection -ComputerName 127.0.0.1 -Port 55432` | BLOCKED (Offline) | `DOCKER_EXIT=1` (`dockerDesktopLinuxEngine` offline), `TcpTestSucceeded=False` |
| Native Android APK Build (Gradle), Emulator Runtime, iPhone Safari PWA & Live PostgreSQL E2E | Not run | NOT EXECUTED | Blocked by offline Docker/PostgreSQL backend; no separate Receptionist APK (`apps/web/src/app/app/[schoolSlug]` serves iPhone PWA, while `apps/mobile` does not bundle `react-native-web`) |

## Phase 09 Unit Test Coverage (`apps/mobile/tests/phase09-receptionist.test.tsx` — 8 Tests)
1. Routes `RECEPTIONIST` and `FRONT_OFFICE_STAFF` to `/(receptionist)` with strict workspace isolation.
2. Registers the 5 localized EN & HI bottom tabs (`Home`/`होम`, `Visitors`/`आगंतुक`, `Enquiries`/`पूछताछ`, `Appointments`/`मुलाकातें`, `More`/`अधिक`) and 4 hidden front-desk routes (`pickup-releases`, `lost-found`, `directory`, `reports`).
3. Renders dashboard from `/api/v1/mobile/dashboards/receptionist`, highlights urgent pickups, and handles errors (`ApiQueryErrorState`) without zero counts.
4. Handles Visitors: duplicate active check-in guard, QR verification (`POST /api/v1/mobile/qr/verify`), and checkout confirmation (`BottomSheet` + `ConfirmationDialog`).
5. Supports Admission Enquiries creation (`POST` with duplicate protection), call-enquiry logging (`POST /contact-enquiries`), and follow-up updates.
6. Prevents conflicting host appointments (30-min window) and confirms requested appointments (`PATCH`).
7. Enforces Early Departure safety: blocks revoked/same-user release and confirms verified physical release (`POST /release`).
8. Supports Lost & Found logging, `403`-free Daily Reports (`/api/v1/school/reports` avoided), and Hindi Dark Mode `More` screen.
