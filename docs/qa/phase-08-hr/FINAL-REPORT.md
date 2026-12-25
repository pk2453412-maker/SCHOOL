# Phase 08 — HR final report

## A. Portal coverage

- **Functional groupings discovered:** 14 source-derived areas, listed in [FEATURE-INVENTORY.md](./FEATURE-INVENTORY.md). This includes employee self-service and payroll shared with the HR role.
- **Website routes:** 20 HR page files and 13 payroll page files.
- **PWA routes:** shared Website route tree; PWA manifest and school-scoped service-worker routes exist.
- **Android HR route files:** 16 TSX files (the HR tab layout plus 15 screens); additional leadership routes cover HR, recruitment, onboarding and payroll.
- **Relevant API routes:** 14 under `/api/v1/school/hr` and 20 under `/api/v1/school/employees`.
- **Buttons/actions identified:** not exhaustively counted. Actions vary with permission and record state; no static count is claimed.
- **Repository unit tests:** 718 passed, 31 skipped. **Mobile tests:** 500 passed. These counts describe automated tests, not the number of product features verified.
- **HR feature workflows verified against PostgreSQL:** 0. QA setup was blocked before DB connection.

## B. Platform status

| Platform | Tested | Passed | Failed | Blocked | Status |
| --- | --- | ---: | ---: | --- | --- |
| Website | Repo tests, changed-file ESLint, web typecheck attempt | 718 repo tests; HR attendance ESLint | Web typecheck has unrelated platform support/CRM errors | Authenticated DB/browser UI and production build | PARTIALLY VERIFIED |
| PWA | Shared source inventory and Chromium self-check | One in-memory Chromium test (not a PWA route test) | None confirmed | Install, offline, push and authenticated portal workflows | BLOCKED |
| Android | Full mobile suite, TypeScript check and offline JS bundle export | 500 mobile tests; typecheck; Android JS bundle export | None in the mobile suite | Native device/emulator runtime; `adb` is unavailable | PARTIALLY VERIFIED |

## C. Bug fix summary

| Problem | Priority | Root cause | Fix applied | Retest status |
| --- | --- | --- | --- | --- |
| HR calendar selected a UTC date instead of school date | P1 | Five screens sliced UTC ISO date | School-timezone calendar helper used in home, attendance, add employee, shifts and lifecycle | Mobile suite passed |
| Attendance directory stopped at 150; totals reflected only fetched rows | P1 | Fixed query take and page-local counts | Bounded server paging, full filtered count, status aggregates and Android paging | Mobile suite passed; DB query unverified |
| Attendance punch times were not localized | P1 | Raw instants were displayed directly | School-timezone formatting on Android | Mobile regression passed |
| Android branch transfer could submit without a target | P2 | UI offered the transfer kind but omitted `toBranchId` | Authorized branch picker and target validation | Regression asserts no-target error and submitted branch ID |

## D. Feature parity report

| Feature | Website | PWA | Android | Final status |
| --- | --- | --- | --- | --- |
| HR directory, employee creation and employee detail | Dedicated HR routes/APIs | Shared Website source | Dedicated HR routes plus shared detail | Source present; persistence/sync blocked |
| Attendance, shifts, leave and approvals | Shared web portal/APIs | Shared Website source | Dedicated mobile screens | Selected mobile logic tested; DB parity blocked |
| Recruitment and onboarding | Dedicated routes/APIs | Shared Website source | Leadership-shared routes linked from HR More | Domain and component tests; runtime parity blocked |
| Payroll and employee payslips | Dedicated payroll routes/APIs | Shared Website source | Leadership payroll and employee self-service routes | Domain PDF/calculation tests; DB/download parity blocked |
| ID cards, certificates and employee documents | Web routes/APIs | Shared Website source | Document issue and document routes | Synthetic PDF code tested; visual/download parity blocked |
| Transfer and separation | Dedicated web lifecycle pages | Shared Website source | HR lifecycle screen | Branch destination gap fixed; DB effect blocked |

No working Website feature was removed. Android and PWA runtime parity is not fully verified.

## E. Payroll accuracy report

Controlled unit fixture only; no real payroll records or statutory rates were used.

| Calculation | Expected | Actual | Difference | Status |
| --- | ---: | ---: | ---: | --- |
| Basic pay across two half-month compensation windows | INR 25,000.00 | INR 25,000.00 | INR 0.00 | PASS |
| HRA across the same windows | INR 10,000.00 | INR 10,000.00 | INR 0.00 | PASS |
| Gross | INR 35,000.00 | INR 35,000.00 | INR 0.00 | PASS |
| Net when statutory rules are explicitly reviewed exempt | INR 35,000.00 | INR 35,000.00 | INR 0.00 | PASS |
| Unconfigured statutory rules | Review required | `REVIEW_REQUIRED` | N/A | PASS |
| Paid leave in attendance snapshot | 2 payable units | Included; 24 total payable units | N/A | PASS |
| Overtime, advance recovery and school payroll totals | Database-backed expected value | Not measured | N/A | NOT TESTED |

## F. Document verification

| Document | Preview | Download | Print | Mobile | Status |
| --- | --- | --- | --- | --- | --- |
| Employee ID card | Synthetic PDF generator test | Not tested | Not tested | Screen source only | PARTIALLY VERIFIED |
| Offer letter / certificate | Synthetic PDF generator tests | Not tested | Not tested | Issue screen source only | PARTIALLY VERIFIED |
| Payslip | Synthetic PDF signature test | Not tested | Not tested | Employee route source only | PARTIALLY VERIFIED |
| Appointment, experience, salary and relieving letters | Not tested as complete templates | Not tested | Not tested | Not tested | NOT TESTED |

No screenshots of generated documents were captured.

## G. UI improvements

- Added server-wide workforce totals and paging controls to Android attendance.
- Localized punch time and HR calendar dates to the school timezone.
- Added a required authorized destination branch for Android branch transfers.
- Screenshot directories exist under `screenshots/`; no before/after authenticated captures were available.

## H. Code changes

- **Modified:** Android HR date, attendance, lifecycle, API, locale and test files; web attendance API/service and school-timezone helper; shared HRMS transfer schema and domain test.
- **Created:** Phase 08 feature inventory, parity matrix, bug tracker, module test notes, calculation evidence, result report, final report and screenshot-directory notes.
- **Backend:** attendance register pagination, aggregates and school-local defaults.
- **Database:** no schema or data changes.
- **Regression tests:** calendar/time formatting, attendance summary/paging, and branch-transfer destination validation in mobile UI and shared API schema.
- Existing unrelated untracked workspace folders were preserved. Changes were not staged or pushed.

## I. Remaining issues

- `pnpm qa:setup` could not start the isolated PostgreSQL/Redis containers because Docker Desktop's `dockerDesktopLinuxEngine` named pipe is missing. It stopped before database access; no migration or record was touched.
- Website typecheck still fails in unrelated support and sales CRM files; changed HR attendance files were absent from its diagnostics.
- Authenticated Website/PWA workflows, PWA lifecycle, PostgreSQL synchronization and large synthetic datasets remain untested.
- Android emulator/device runtime and generated document visuals/downloads remain untested.
- No authenticated browser session or visual screenshots were available.

## J. Final verdict

**PARTIALLY VERIFIED.** Full repository unit tests (718 passed, 31 skipped), full mobile tests (500 passed), mobile typecheck, affected-file ESLint, Android JS export and a Playwright browser self-check passed. Four confirmed attendance/branch-transfer defects are fixed and covered. Full HR workflow completion and platform parity remain blocked by the isolated QA Docker service and unavailable native runtime. Phase 9 was not started.
