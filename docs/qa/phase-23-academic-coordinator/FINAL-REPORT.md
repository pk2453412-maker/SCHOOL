# Phase 23 — Final QA & Parity Report (Target Portal: Academic Coordinator)

**Project:** Arclivo School Cloud (`C:\Users\i-Windows\Documents\BOT`)  
**Phase:** 23 — Target Portal: Coordinator / Academic Coordinator (Website + PWA + Android App)  
**Overall Phase 23 Outcome:** **Completed within host constraints (`PARTIALLY VERIFIED` overall: all Web/Mobile/Backend unit, component & RBAC suites `PASS`; live PostgreSQL DB & emulator runtime checks `BLOCKED`)** — Full Academic Coordinator portal verified across all 5 mobile tabs + 6 sub-screens + leadership academic extensions + Web/PWA overview, fixing 3 confirmed bugs (`P23-BUG-01`..`03`).

---

## 1. Discovered Features & Role Governance

Audit of [role-registry.ts](file:///C:/Users/i-Windows/Documents/BOT/packages/permissions/src/registry/role-registry.ts) confirms `ACADEMIC_COORDINATOR` holds dedicated permissions across academic planning (`classes.*`, `sections.*`, `subjects.*`, `curriculum.*`, `academics.*`), timetable generation & publishing (`timetable.*`, `timetable.manage_substitutions`), LMS & lesson plan approvals (`school.lms.lesson_plans.approve`, `school.lms.assignments.review`, `school.lms.quizzes.publish`), attendance & leave approvals (`attendance.*`, `leave.approve`), and examination review (`school.exams.marks.review`, `school.exams.results.review`), while cleanly withholding executive result approval/publishing (`results.approve`, `results.publish`) and finance/school billing mutations.

---

## 2. Production Fixes Implemented & Verified

1. **`P23-BUG-01` — School Timezone Parity Across Coordinator `Schedule`, `Reports` & `Home` ([coordinator-api.ts](file:///C:/Users/i-Windows/Documents/BOT/apps/mobile/src/features/coordinator/coordinator-api.ts), [schedule.tsx](file:///C:/Users/i-Windows/Documents/BOT/apps/mobile/app/(academic-coordinator)/schedule.tsx), [reports.tsx](file:///C:/Users/i-Windows/Documents/BOT/apps/mobile/app/(academic-coordinator)/reports.tsx), [index.tsx](file:///C:/Users/i-Windows/Documents/BOT/apps/mobile/app/(academic-coordinator)/index.tsx)):**
   - Replaced UTC `new Date().toISOString().slice(0, 10)` and local-device `getHours()` with `getSchoolTodayIso()` and `getSchoolMinutesOfDay()` anchored to `bootstrap?.school.timezone`.
   - Verified in [phase23-coordinator-enhancements.test.tsx](file:///C:/Users/i-Windows/Documents/BOT/apps/mobile/tests/phase23-coordinator-enhancements.test.tsx) (`Asia/Kolkata` & `America/New_York` UTC midnight rollover + daily schedule query).
2. **`P23-BUG-02` — Authorized `Attendance`, `Approvals`, and `Tasks` Added to Mobile `More` Directory ([more.tsx](file:///C:/Users/i-Windows/Documents/BOT/apps/mobile/app/(academic-coordinator)/more.tsx), [coordinator-locale.ts](file:///C:/Users/i-Windows/Documents/BOT/apps/mobile/src/features/coordinator/coordinator-locale.ts)):**
   - Added permission-gated rows (`caps.canViewAttendance`, `caps.canViewApprovals || caps.canViewLeaveApprovals`, `caps.canViewTasks`) and Hindi strings (`"उपस्थिति"`, `"स्वीकृतियाँ"`, `"कार्य"`).
   - Verified EN/HI rendering & permission suppression in [phase23-coordinator-enhancements.test.tsx](file:///C:/Users/i-Windows/Documents/BOT/apps/mobile/tests/phase23-coordinator-enhancements.test.tsx).
3. **`P23-BUG-03` — Web `/portal/academics` Dashboard Real `Draft Hard Conflicts` Count ([academics/page.tsx](file:///C:/Users/i-Windows/Documents/BOT/apps/web/src/app/(portal)/portal/academics/page.tsx), [academics-timetable.service.ts](file:///C:/Users/i-Windows/Documents/BOT/apps/web/src/server/academics/academics-timetable.service.ts)):**
   - Replaced hardcoded `draftHardConflicts: 0` by joining `timetable_versions.hard_conflict_count` (`draft_hard_conflict_count`) in `listTimetables()` and summing draft conflict counts in `AcademicsOverviewPage`.
   - Verified in [phase23-coordinator-web.test.tsx](file:///C:/Users/i-Windows/Documents/BOT/tests/qa/phase23-coordinator-web.test.tsx) (`2/2 PASS`).

---

## 3. Post-Edit Verification Summary & Blockers

- **Mobile TypeScript (`pnpm --filter @arclivo/mobile typecheck`):** Exit `0`.
- **Full `@arclivo/mobile` Suite:** `61/61` files passed (`523/523` tests).
- **Phase 23 Web/Backend + Phase 13 Exam Permission Suite:** `3/3` files passed (`6/6` tests).
- **Security Release Gates (`vitest.security.config.ts`):** `7/7` files passed (`40/40` tests).
- **Remaining Blockers (`BLOCKED`):** Docker PostgreSQL engine and Android `adb`/emulator are unavailable on this Windows host, blocking live DB query execution, installed PWA offline sync, and on-device Android verification.

---

## 4. Phase 23 Documentation Index

1. [FEATURE-INVENTORY.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-23-academic-coordinator/FEATURE-INVENTORY.md)
2. [PLATFORM-COMPARISON.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-23-academic-coordinator/PLATFORM-COMPARISON.md)
3. [BUG-TRACKER.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-23-academic-coordinator/BUG-TRACKER.md)
4. [UI-AUDIT.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-23-academic-coordinator/UI-AUDIT.md)
5. [CLASS-AND-TEACHER-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-23-academic-coordinator/CLASS-AND-TEACHER-TESTS.md)
6. [TIMETABLE-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-23-academic-coordinator/TIMETABLE-TESTS.md)
7. [SYLLABUS-AND-PLANNING-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-23-academic-coordinator/SYLLABUS-AND-PLANNING-TESTS.md)
8. [EXAMINATION-AND-REPORT-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-23-academic-coordinator/EXAMINATION-AND-REPORT-TESTS.md)
9. [PERMISSION-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-23-academic-coordinator/PERMISSION-TESTS.md)
10. [CROSS-PORTAL-TESTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-23-academic-coordinator/CROSS-PORTAL-TESTS.md)
11. [TEST-RESULTS.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-23-academic-coordinator/TEST-RESULTS.md)
12. [FINAL-REPORT.md](file:///C:/Users/i-Windows/Documents/BOT/docs/qa/phase-23-academic-coordinator/FINAL-REPORT.md)
