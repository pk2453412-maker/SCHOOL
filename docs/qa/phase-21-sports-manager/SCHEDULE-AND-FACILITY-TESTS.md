# Phase 21 — Sports Schedule & Facility Booking Tests

**Scope:** `ClassroomType.SPORTS_FACILITY`, `PeriodSlotType.SPORTS`, `validateTimetableVersion` (`packages/academics/src/timetable/conflicts.ts`), and `ClassroomManager` (`AcademicFacultyAndFacilities.tsx`).

---

## Executed Test Cases

| Case ID | Scenario | Enforced Rule | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **SP-FAC-01** | Concurrent / double-booked `SPORTS_FACILITY` timetable entry (`Athletics Ground`, weekday 3, 10:00–10:45) | `validateTimetableVersion` detects `HARD` conflict (`ROOM_OVERLAP`) | `tests/qa/phase21-sports-manager-backend.test.ts` | **PASS** |
| **SP-FAC-02** | Group strength (`60`) exceeding `SPORTS_FACILITY` capacity (`40`) | `validateTimetableVersion` detects `HARD` conflict (`ROOM_CAPACITY_EXCEEDED`) | `tests/qa/phase21-sports-manager-backend.test.ts` | **PASS** |
| **SP-FAC-03** | Web `ClassroomManager` displays & filters `SPORTS_FACILITY` rooms (`SPORTS` badge) | Shows sports count and isolates `"Main Sports Ground (GND-1)"` when `"Sports Facilities"` is selected | `tests/qa/phase21-sports-facilities-web.test.tsx` | **PASS** |
| **SP-FAC-04** | Standalone sports tournament / inter-house fixture scheduler | Not implemented in ERP schema | — | **NOT APPLICABLE** |
| **SP-FAC-05** | Live PostgreSQL timetable & CMS sports event scheduling | Real DB execution | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
