# Phase 1 Mobile Testing Report

## 1. Automated Unit, Component & Integration Tests (`apps/mobile`)
Executed via `pnpm --filter @arclivo/mobile test` (`vitest run --config vitest.config.ts`):

| Suite | Tests | Scope Verified |
| --- | --- | --- |
| `src/config/environment.test.ts` | 2 | Public env URL rules, dev HTTP vs prod HTTPS enforcement |
| `src/features/school/school-discovery.test.ts` | 4 | School code verification, inactive/not-found errors, normalization |
| `tests/mobile-api-auth-machine.test.ts` | 6 | Centralized HTTP client, correlation ID, refresh single-flight, error classification |
| `tests/mobile-auth-session.test.ts` | 6 | Session state machine transitions, SecureStore token persistence, revocation |
| `tests/mobile-offline-sync.test.ts` | 2 | Offline draft queue scoping, idempotent replay & conflict handling |
| `tests/mobile-rbac-navigation-cache.test.ts` | 4 | Role capability matrix, route guard authorization, epoch query cache isolation |
| `tests/mobile-security-isolation.test.ts` | 6 | Multi-school isolation, record/field protection, secret sanitization |
| `tests/mobile-three-schools-journeys.test.ts` | 3 | Multi-school isolation journeys & switching |
| `tests/mobile-white-label-lock.test.ts` | 3 | White-label APK school lock vs master discovery mode |
| `tests/mobile-ui-states.test.tsx` | 6 | Loading/empty/error states, Admin People & Approvals & Reports contracts |
| `tests/mobile-design-system-a11y.test.tsx` | 5 | Contrast ratios, brand accent safety, 44/48dp targets, Hindi coverage, reduced motion |
| `tests/visual/capture-screens.test.tsx` | 1 | 26 screen HTML snapshot renders across auth, dashboards, themes & locales |
| **Total Mobile Vitest** | **48** | **12 test files passed (`0` failures, `0` skipped)** |

## 2. Live End-to-End Integration Against Local Backend (`192.168.31.21:3000` & `127.0.0.1:3000`)
Executed `phase1-e2e-verify.mjs` against running Next.js API + PostgreSQL (`127.0.0.1:55432`) for demo school `SPS-DEMO-001` (Sunrise Public School) using isolated credentials in `.env.local-demo-accounts`:
- **Health**: `GET /api/health` on both loopback (`127.0.0.1:3000`) and LAN (`192.168.31.21:3000`) -> `200`.
- **School Discovery**: `POST /api/auth/discover` with lowercase `"sps-demo-001"` -> `200`; invalid code -> `404`.
- **All 9 Seeded School Roles Authenticated & Queried Live (`200`)**:
  - `SUNRISE_SCHOOL_ADMIN_*`: `login 200`, `me 200`, `/api/v1/school/students` (`3`), `/employees` (`6`), `/leave/applications` (`1`), `/attendance/corrections` (`1`), `/reports` (`2`), `POST /reports/[id]/execute` (`200`, `"Faculty & Staff Distribution Report"`).
  - `SUNRISE_PRINCIPAL_*`: `login 200`, `me 200`, multi-role workspace `["EMPLOYEE","ADMIN"]`.
  - `SUNRISE_TEACHER_*`: `login 200`, `me 200`, multi-role `["TEACHER","EMPLOYEE"]`, `/dashboards/teacher` `200`.
  - `SUNRISE_EMPLOYEE_*`, `SUNRISE_HR_*`, `SUNRISE_ACCOUNTANT_*`, `SUNRISE_LIBRARIAN_*`: all `login 200`, `me 200`, role-appropriate dashboards/workspaces verified `200`.
  - `SUNRISE_STUDENT_*`: `login 200`, `me 200`, `/dashboards/student` `200`, `/student/homework` `200`, negative check `/api/v1/school/students` -> `403`.
  - `SUNRISE_PARENT_*`: `login 200`, `me 200`, `/dashboards/parent` `200` (`childrenCount: 2`).
- **Session Lifecycle**: Refresh rotation (`200`), rotated access token verified, stale refresh token replay rejected (`401 SESSION_EXPIRED`), logout (`200`), post-logout `/api/v1/mobile/me` rejected (`401`).
- **Unauthenticated Check**: `/api/v1/mobile/me` without bearer -> `401`.

## 3. QA Control Center Integration
- Super Admin QA Control Center registers `"mobile-foundation"` in `apps/web/src/server/qa/control-center/profile-registry.ts` pointing to `apps/mobile/vitest.config.ts`.
- Related server test suites (`vitest.qa-control.config.ts` and `mobile-core.service.test.ts`) will also be re-run in final Phase 1/2 acceptance verification.

## 4. Physical Android Device Testing
- **Status**: **PENDING** (no physical Android handset or ADB target connected in the build environment). See `PHYSICAL_DEVICE_CHECKLIST.md` for owner verification steps.
