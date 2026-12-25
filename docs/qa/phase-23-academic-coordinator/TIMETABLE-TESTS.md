# Phase 23 — Timetable, Schedule & Substitution Tests

**Scope:** `AcademicCoordinatorScheduleScreen`, `AcademicCoordinatorTimetablesScreen`, `listTimetables()` (`academics-timetable.service.ts`), `validateTimetableVersion()` (`conflicts.ts`), and `@arclivo/operations/front-office` school-timezone date helpers.

---

## 1. Test Coverage Matrix

| Case ID | Scenario | Enforced Behavior | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **AC-TT-01** | School-timezone "Today" & minutes-of-day calculation across UTC midnight (`P23-BUG-01`) | `2026-12-24T20:00:00Z` maps to `"2026-12-25"` / `90` min in `Asia/Kolkata` and `"2026-12-24"` in `America/New_York`; `schedule.tsx` requests daily slots using school date | `apps/mobile/tests/phase23-coordinator-enhancements.test.tsx` | **PASS** |
| **AC-TT-02** | Master Timetable conflict guard before publishing | Mobile `Publish` button disabled while `hard_conflict_count > 0`; `validateTimetableVersion` blocks `ROOM_OVERLAP` / `ROOM_CAPACITY_EXCEEDED` | `timetables.tsx:419`, `phase08-academic-coordinator.test.tsx`, `phase21-sports-manager-backend.test.ts` | **PASS** |
| **AC-TT-03** | Web `/portal/academics` Dashboard surfaces actual draft hard conflicts (`P23-BUG-03`) | Sums `draft_hard_conflict_count` (`4`) from `listTimetables()` instead of hardcoded `0` | `tests/qa/phase23-coordinator-web.test.tsx` (`2/2 PASS`) | **PASS** |
| **AC-TT-04** | Period classification & active substitution display on Home & Schedule tabs | `classifyScheduleSlots()` separates completed/current/upcoming periods cleanly; displays substitute teacher when override active | `phase08-academic-coordinator.test.tsx`, `index.tsx:266` | **PASS** |
| **AC-TT-05** | Live PostgreSQL solver run & timetable PDF generation | Real DB execution | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
