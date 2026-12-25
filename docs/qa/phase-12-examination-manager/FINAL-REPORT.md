# Phase 12 — Examination Manager final report

## A. Portal coverage

- **20** functional module families discovered, with **32** website pages, **37** examination API handlers and **28** Android route files.
- PWA uses the website route tree; install and offline behavior were not run in a browser.
- Individual controls and total feature counts were not exhaustively measured because actions vary by role and record state. The feature inventory identifies implemented areas and evidence limits.
- Automated evidence: root Vitest suite (141 files passed, 19 skipped; 729 tests passed, 31 skipped), Phase 22 synthetic services (3 files, 5 passed), examination package (5 files, 30 passed), and mobile suite (54 files, 501 passed). These suites overlap in scope and are not a count of every portal feature.
- Features passed/failed/blocked/not tested cannot be assigned a complete portal-wide total from these selective suites; no 100% coverage claim is made.

## B. Platform status

| Platform | Tested | Passed | Failed | Blocked / not tested | Status |
| --- | --- | --- | --- | --- | --- |
| Website | Root and synthetic service tests; package checks; webpack compilation | Root suite 729; synthetic services 5; examination package 30; package TypeScript/lint; webpack compilation | Web typecheck reports 34 pre-existing Support/Marketing/CRM errors; Next build TypeScript worker ran out of heap | Authenticated browser and isolated PostgreSQL workflows | PARTIALLY VERIFIED |
| PWA | Shared web source/tests and webpack compilation | Shared suite/build compilation evidence above | Same web typecheck/build TypeScript-stage limits | Install, offline, responsive browser, print and authenticated workflows | PARTIALLY VERIFIED |
| Android | Mobile suite, typecheck and debug APK build | 501 tests; mobile TypeScript; `assembleDebug` | None observed in these checks | Emulator/device, QR, offline, file-share and print behavior | PARTIALLY VERIFIED |

The debug APK is at `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` (305,992,459 bytes). A successful build does not establish runtime correctness.

## C. Bug fix summary

| Problem | Priority | Root cause | Fix applied | Retest status |
| --- | --- | --- | --- | --- |
| Staggered overlapping class or room intervals could pass auto-scheduling | P1 | Slots were reserved by exact start minute | Check actual interval overlap | PASS — regression test |
| Solver accepted dates outside the configured exam window | P1 | Supplied dates were not constrained | Pass exam start/end window to solver | PASS — regression test |
| Manual schedule room capacity used whole-exam candidate totals | P1 | Capacity count was not class/section scoped | Count registered, seat-required candidates for selected class/section | PASS — capacity regression; DB integration blocked |
| Schedule subject/class mapping could be invalid | P1 | Save path did not fully validate configured exam subject mapping | Validate branch/session, class/section and configured subject mapping | PASS — synthetic negative mapping regression; PostgreSQL integration blocked |
| Schedule conflicts with another approved/published exam were not checked | P1 | Validation was limited to the current version | Check other approved/published schedules at save and publish | PASS — pure conflict regression; DB integration blocked |
| Grade scales could exceed 0–100 or leave gaps | P1 | Bounds and complete coverage were not enforced | Require finite 0–100 bounds and coverage from 0 through 100 | PASS — regression tests |
| Deferred assessments could be treated as exempt and results look complete | P0 | Deferred and exempted components shared exclusion behavior | Keep deferred work unresolved; preserve actual exemption behavior | PASS — regression test; live policy records not tested |

Details: [BUG-TRACKER.md](./BUG-TRACKER.md).

## D. Feature parity report

| Feature | Website | PWA | Android | Final status |
| --- | --- | --- | --- | --- |
| Planning, schedule, halls, marks and results | Routes/services present; selected automated checks | Same web route tree and source checks | Native routes/screens and mobile tests | PARTIALLY VERIFIED |
| Question bank and online exam | Controller workspace/source found | Same web workspace | Dedicated routes present | NOT TESTED end to end |
| Documents and print | Generation code and buffer/QR contracts | Same web implementation | Native screens present | PARTIALLY VERIFIED; preview/download/print not exercised |
| Offline actions | Browser behavior not exercised | Install/offline not exercised | Selected draft actions have contract coverage | NOT TESTED end to end |

Route presence is not proof of feature parity. Cross-platform data synchronization needs authenticated synthetic records and live runtime access.

## E. Academic calculation accuracy

| Calculation | Expected | Actual | Difference | Status |
| --- | --- | --- | --- | --- |
| Deferred assessment | Result remains incomplete until marks are supplied | `INCOMPLETE` | 0 status mismatch in regression case | PASS (unit test) |
| Percentage, grade, GPA, rank and pass rate | Follow configured scale and rounding policies | Shared deterministic cases pass; live fixture comparison unavailable | Not measured against PostgreSQL records | PARTIALLY VERIFIED |
| Subject/total/maximum/weighted marks, class average | Match independently calculated synthetic fixture | No complete isolated fixture run | Not measured | NOT TESTED end to end |

## F. Examination workflow report

| Workflow | Website | PWA | Android | Final status |
| --- | --- | --- | --- | --- |
| Examination creation | Source and synthetic service checks | Same web implementation | Native screen/source and mobile suite | PARTIALLY VERIFIED |
| Timetable save/publication | Solver and service regression checks | Same web implementation | Native schedule screens; runtime not exercised | PARTIALLY VERIFIED |
| Seating arrangement | Capacity/source checks | Same web implementation | Native hall screens; no live allocation | PARTIALLY VERIFIED |
| Invigilator assignment | Source/test coverage | Same web implementation | Native duty screens; runtime not exercised | PARTIALLY VERIFIED |
| Marks entry and approval | Shared/unit and source coverage | Same web implementation | Mobile suite passed; device workflow not exercised | PARTIALLY VERIFIED |
| Result processing/publication | Calculation and approval contracts | Same web implementation | Native result screens; runtime not exercised | PARTIALLY VERIFIED |
| Revaluation/supplementary/promotion | Source and selected service coverage | Same web implementation | Native routes discovered | NOT TESTED end to end |

## G. Document verification

| Document | Preview | Download | Print | Mobile | Status |
| --- | --- | --- | --- | --- | --- |
| Timetable, admit card, question paper, seating plan, attendance sheet, marksheet, report card and consolidated reports | No authenticated preview | No authenticated download | Not exercised | Routes/screens discovered, not exercised | NOT TESTED end to end |

PDF buffer and QR generation contracts exist for admit cards and report cards. No synthetic rendered-document screenshots were available.

## H. UI improvements

- Exam schedule validation and room-capacity behavior were corrected at the service boundary.
- No visual redesign was applied without browser evidence. Website/PWA and Android before/after screenshots could not be captured because authenticated browser/device sessions were unavailable.
- See [UI-AUDIT.md](./UI-AUDIT.md) and the screenshot-directory READMEs for limits.

## I. Code changes

- Shared solver now checks interval overlaps and exam date windows; schedule validation uses class/section counts.
- Schedule service validates class/section/branch/session and configured subject mapping, and checks approved/published schedule conflicts on save and publication.
- Grade-scale validation now enforces finite 0–100 coverage.
- Deferred assessment handling now keeps affected results incomplete.
- Added `packages/examinations/tests/phase12-scheduling-grading-regressions.test.ts` with 8 regression cases and an isolated synthetic Phase 22 service test setup.
- No database schema changes were made for Phase 12.
- Working tree also contains changes from earlier phases; they were preserved and not staged, committed or pushed as part of this phase.

## J. Remaining issues and blockers

- An isolated PostgreSQL-backed test environment was unavailable; no production examination data or marks were used.
- Web typecheck has 34 diagnostics in unrelated Support/Marketing/CRM code. The web webpack compilation passed, then the Next TypeScript worker exhausted its 4 GB heap. The production build is therefore incomplete.
- No authenticated browser/PWA, Android emulator/device, PDF print, QR scan, or screenshot evidence was available.
- Dashboard statistics were not compared with known database records; cross-portal synchronization, online-exam timing/answers, end-to-end revaluation, supplementary and promotion flows remain unverified.
- Prisma validation passed with existing referential-action warnings.

## K. Final verdict

**PARTIALLY VERIFIED.** Confirmed shared scheduling, grading and deferred-result defects have fixes and regression evidence. The examination package, root tests, mobile tests and Android debug build passed their reported checks. Authenticated database, browser/PWA and device workflows remain blocked or untested, and the web production build did not complete its TypeScript stage. No complete feature coverage or full PASS claim is made.
