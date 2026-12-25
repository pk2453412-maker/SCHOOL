# Phase 20 — Laboratory Room Scheduling & Conflict Tests

**Scope:** `Classroom` (`SCIENCE_LAB`, `COMPUTER_LAB`), `validateTimetableVersion` (`packages/academics/src/timetable/conflicts.ts`), and `academics-timetable.service.ts`.

---

## Executed Test Cases

| Case ID | Scenario | Enforced Rule | Evidence | Status |
| :--- | :--- | :--- | :--- | :--- |
| **LAB-SCH-01** | Practical subject requiring `SCIENCE_LAB` placed in `STANDARD_CLASSROOM` | `validateTimetableVersion` flags `HARD` conflict (`INVALID_ROOM_TYPE`), blocking publication | `tests/qa/phase20-lab-assistant-backend.test.ts` + `enrichEntriesWithRequirements()` in `academics-timetable.service.ts` | **PASS** |
| **LAB-SCH-02** | Overlapping timetable entries assigned to the same `SCIENCE_LAB` room (`08:00–08:45`, same weekday & date window) | `validateTimetableVersion` flags `HARD` conflict (`ROOM_OVERLAP`) | `tests/qa/phase20-lab-assistant-backend.test.ts` | **PASS** |
| **LAB-SCH-03** | Web `ClassroomManager` filters `SCIENCE_LAB` and `COMPUTER_LAB` rooms cleanly | Counts `3 total · 2 labs` and filters between Laboratories and Standard Classrooms | `tests/qa/phase20-lab-assistant-web.test.tsx` | **PASS** |
| **LAB-SCH-04** | Standalone ad-hoc teacher lab preparation / standalone lab period booking table | Not implemented in ERP schema (`NOT APPLICABLE`) | — | **NOT APPLICABLE** |
| **LAB-SCH-05** | Live PostgreSQL timetable save & publish against DB constraints | Real `FOR UPDATE` locking & DB persistence | Unavailable (Docker PostgreSQL engine absent) | **BLOCKED** |
