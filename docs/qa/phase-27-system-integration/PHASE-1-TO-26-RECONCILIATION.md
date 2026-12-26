# Phase 27 — Phase 1 to 26 Evidence Reconciliation & Gap Inventory

**Source Evidence Reviewed:** All QA directories under `docs/qa/*`, role-specific architecture docs (`docs/accountant-mobile/`, `docs/librarian-portal-v2/`), and automated suites across `tests/` and `apps/mobile/tests/`.

---

## 1. Phase-by-Phase QA Evidence Inventory

| Phase / Folder | Target Domain | QA Docs Present in `docs/qa/` | Code & Automated Evidence | Gaps & Blocked Checks |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 01 (`phase-01-school-admin`)** | School Admin | Yes (`FINAL-REPORT.md` + sub-docs) | `/portal/` PWA start URL fixed; `138` eligible modules mapped | Live DB/browser/Android device runs blocked; web build hit heap limit |
| **Phase 02 (`phase-02-principal`)** | Principal | Yes + `principal-android-parity/` | `102` eligible modules; timezone-aware dashboard metrics fixed | Live DB/browser/device blocked |
| **Phase 03 (`phase-03-vice-principal`)** | Vice Principal | Yes | `53` eligible modules; `12` VP routes + `15` leadership routes | DB/device blocked; 7 backend capability gaps noted (`UI` + `missing features`) |
| **Phase 04 (`phase-04-teacher`)** | Teacher / Class Teacher | Yes | `18` web pages, `27` mobile screens; period/branch/marks fixes | Live DB/device/screenshots blocked |
| **Phase 05 (`phase-05-student`)** | Student | Yes | `20` web pages, `26` mobile screens, `34` synthetic variants captured | Live DB/device/real payments blocked |
| **Phase 06 (`phase-06-parent`)** | Parent / Guardian | Yes | `23` web pages, `21` mobile screens; child-switch & sibling fee isolation fixed | **Phase 27 found & fixed** missing `/ledger` suffix on `MOBILE_ENDPOINTS.parentFeeLedger` |
| **Phase 07 (Missing `docs/qa/phase-07-*`)** | **Accountant / Finance** | **GAP in `docs/qa/`** (documented under `docs/accountant-mobile/`) | `apps/mobile/app/(accountant)/*`, `accountant-workspace.test.ts`, `phase17-cashier-mobile.test.tsx`, `pnpm --filter @arclivo/mobile test` | No `docs/qa/phase-07-*` standardized report folder; live DB blocked |
| **Phase 08 (`phase-08-hr`)** | HR & Payroll | Yes | `20` HR + `13` payroll web pages; `16` Android HR TSX files; branch transfer fixed | Live DB/device blocked |
| **Phase 09 (Missing `docs/qa/phase-09-*`)** | **Librarian** | **GAP in `docs/qa/`** (documented under `docs/librarian-portal-v2/`) | `apps/mobile/app/(librarian)/*`, `vitest.librarian.config.ts` (`8` files, `49` tests pass) | No `docs/qa/phase-09-*` folder in `docs/qa/`; hardware barcode scan runtime blocked |
| **Phase 10 (`phase-10-receptionist`)** | Receptionist / Front Desk | Yes | `10` Front Office APIs, `9` mobile screens; host lock + timezone fixed | Live DB/device blocked; 10 prompt modules marked `MISSING` |
| **Phase 11 (`phase-11-admission-manager`)** | Admission Manager | Yes | Online intake wizard, branch/session config, conversion branch fixed | Live DB/device blocked; `20270514000000_admission_branch_sessions` unapplied |
| **Phase 12 (`phase-12-examination-manager`)** | Examination Manager | Yes | `32` web pages, `37` APIs, `28` mobile routes; scheduling/grading/deferred fixes | Live DB/device blocked |
| **Phase 13 (`phase-13-transport-manager`)** | Transport Manager | Yes + extended Phase 10 spec | `6` web pages, `54` transport APIs, `29` mobile files; GPS freshness/capacity fixes | **Phase 27 removed** 2 orphaned unbacked keys (`transportStopById`, `transportRouteById`) |
| **Phase 14 (`phase-14-transport-driver`)** | Transport Driver | Yes + `driver-android-parity/` | `21` mobile routes; delayed-trip, checklist PENDING init, GPS epoch fixes | Physical GPS / background OS task / `adb` runtime blocked |
| **Phase 15 (`phase-15-hostel-warden`)** | Hostel Warden | Yes | `7` web routes, `27+` APIs, `25` mobile routes; `11` bugs fixed (bed/consent/QR) | Live DB/camera/device blocked |
| **Phase 16 (`phase-16-inventory-manager`)** | Inventory Manager | Yes | `11` web routes, `25` mobile routes; `6` bugs fixed (PATCH/PRISMA/3-way recon/CSV) | Live DB/device blocked |
| **Phase 17 (`phase-17-cashier`)** | Cashier (`ACCOUNTANT`/`FEE_COLLECTOR`) | Yes | `7` fixes (`verifyClaimedPayment` PDF/QR, Web `FeeCollectionDesk`, Mobile FIFO/Cheque) | Live DB/device blocked |
| **Phase 18 (`phase-18-security-guard`)** | Security Guard (`FRONT_OFFICE_STAFF`) | Yes | `5` fixes (pickup guardian revocation re-check, hostel gate pass branch scope, QR UI) | Live DB/device blocked |
| **Phase 19 (`phase-19-school-nurse`)** | School Nurse (`students.view_sensitive` etc.) | Yes | `4` privacy/UI fixes (employee blood group mask, hostel medical alert mask, health notes RBAC) | Live DB/device blocked; clinical sick-bay module `NOT APPLICABLE` |
| **Phase 20 (`phase-20-lab-assistant`)** | Lab Assistant (`ASSET_MANAGER`/Academics) | Yes | `3` fixes (damaged/work-order asset lock, timetable lab room requirement, Web filter) | Live DB/device blocked; standalone lab log `NOT APPLICABLE` |
| **Phase 21 (`phase-21-sports-manager`)** | Sports Manager (`SPORTS_FACILITY` etc.) | Yes | `2` fixes (`SPORTS_ACHIEVEMENT` cert on mobile, Web sports facility filter) | Live DB/device blocked; leagues/teams `NOT APPLICABLE` |
| **Phase 22 (`phase-22-counsellor`)** | Counsellor (Appointments/Welfare/Enquiries) | Yes | `2` fixes (Web appointment filters & cancel, Mobile enquiry follow-up notes & a11y) | Live DB/device blocked; clinical referrals `NOT APPLICABLE` |
| **Phase 23 (`phase-23-academic-coordinator`)** | Academic Coordinator | Yes | `3` fixes (school-tz schedule/home, Mobile `More` Attendance/Approvals/Tasks, Web draft conflicts) | Live DB/device blocked |
| **Phase 24 (`phase-24-school-management`)** | School Owner / Management | Yes | `4` fixes (`THIS_SESSION` income metric, school-tz report date, `More` RBAC, context bar) | Live DB/device blocked |
| **Phase 25 (`phase-25-school-website`)** | School Website Management / Builder | Yes | `16` `/portal/website/*` routes, public `(sites)` SSR; `2` mobile CMS lifecycle/tz fixes | Live DB/browser blocked |
| **Phase 26 (`phase-26-platform-admin`)** | Platform Admin Website | Yes (complete 10 files) | `169` platform pages, `226` APIs; `4` security/UX fixes (`P26-BUG-01`..`04`) | Live DB/browser/`next build` blocked; PWA/Android `N/A` |
| **QA Platform (`phase-2`..`phase-5`)** | Continuous QA Infrastructure | Yes (`PHASE_2`..`PHASE_5` docs) | `vitest.qa-control.config.ts` (`8` files, `25` tests pass); `vitest.visual.config.ts` (`10` pass); `vitest.documents.config.ts` (`1` pass) | Isolated QA Docker worker stack offline on this host |

---

## 2. Explicit Missing Report & Test Harness Gaps Identified in Phase 27

1. **`docs/qa/phase-07-*` (Accountant/Finance) and `docs/qa/phase-09-*` (Librarian):** Both modules are implemented and covered by passing unit/component tests, but standardized `docs/qa/phase-07-*` and `phase-09-*` folders were never created during Phases 1–10.
2. **`vitest.phase22.config.ts` Root Node React Resolution:** `tests/phase22/results-reportcards-security-ui.test.tsx` fails under root Vitest (`Cannot find package 'react'`) because root `vitest.phase22.config.ts` lacks a `react`/`react-dom` alias matching the pnpm monorepo layout (`marks-grading-calculations.test.ts` and `exams-scheduling-seating.test.ts` pass `3/3`).
3. **Host Infrastructure Gaps Across All Phases 1–27:** PostgreSQL (`127.0.0.1:55432` & `5432`), Android SDK/emulator/`adb`, release keystore, and live authenticated browser E2E runtime remain unavailable on this Windows host.
